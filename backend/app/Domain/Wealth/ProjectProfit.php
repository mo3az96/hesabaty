<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationData;
use App\Enums\Direction;
use App\Enums\OperationType;
use App\Models\Account;
use App\Models\Category;
use App\Models\Effect;
use App\Models\Jamiya;
use App\Models\Operation;
use App\Models\Setting;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;

/**
 * On the 1st of every month: the project's profit, and out of it the instalment of the jam'iya it feeds.
 * Runs often and does nothing twice, so months missed while the server was down are made up later.
 */
final class ProjectProfit
{
    /** Each month's operations have their own fixed UUID under this one. */
    private const NAMESPACE = '5f0c7b0e-6f0b-4c1f-9b53-1d2a5c1f7e11';

    public function __construct(private readonly Ledger $ledger, private readonly Stake $stake) {}

    public static function rate(): ?BigDecimal
    {
        $rate = Setting::read('profit_rate');

        return $rate === null ? null : BigDecimal::of($rate);
    }

    public function for(string $day): BigDecimal
    {
        $rate = self::rate();

        return $rate === null ? Decimal::money(0) : Decimal::money($this->stake->earning($day)->multipliedBy($rate)->dividedBy(100, 10, RoundingMode::HalfUp));
    }

    /** Monthly profits and yearly distributions together. */
    public function countedSince(string $date): BigDecimal
    {
        return Decimal::money((string) Effect::query()->toBase()->where('direction', Direction::Income->value)->where('date', '>=', $date)
            ->whereIn('category_id', Category::query()->where('system_key', Category::PROJECT_PROFIT)->select('id')->toBase())->selectRaw('COALESCE(SUM(amount), 0) AS total')->value('total'));
    }

    /** @return int how many months were recorded */
    public function run(): int
    {
        $first = $this->stake->firstDay();
        // Not before the opening balances are complete: profit on half of them would be wrong for good.
        if ($first === null || self::rate() === null || ! Setting::read('setup_done', false)) {
            return 0;
        }

        $day = CarbonImmutable::parse($first);
        $day = $day->day === 1 ? $day : $day->startOfMonth()->addMonth();
        $count = 0;
        for (; $day->format('Y-m-d') <= today()->format('Y-m-d'); $day = $day->addMonth()) {
            $count += $this->month($day->format('Y-m-d')) ? 1 : 0;
        }

        return $count;
    }

    private function month(string $day): bool
    {
        return DB::transaction(function () use ($day): bool {
            $chart = Chart::locked();
            $uuid = fn (string $what): string => Uuid::uuid5(self::NAMESPACE, "$what:$day")->toString();
            $profit = $this->for($day);
            // One the owner deleted stays deleted.
            if (! $profit->isPositive() || Operation::withTrashed()->where('uuid', $uuid('profit'))->exists()) {
                return false;
            }
            $this->ledger->record(OperationData::from(['uuid' => $uuid('profit'), 'type' => OperationType::Profit, 'date' => $day, 'amount' => $profit]));

            $jamiya = Jamiya::query()->where('fed_by_profit', true)->whereRelation('account', 'archived_at', null)->first();
            if ($jamiya !== null) {
                $needed = (new JamiyaStatus($jamiya, $day))->remaining;
                $feed = $needed->isLessThan($profit) ? $needed : $profit;
                if ($feed->isPositive()) {
                    $this->ledger->record(OperationData::from([
                        'uuid' => $uuid('jamiya'), 'type' => OperationType::ProfitToJamiya, 'date' => $day, 'amount' => $feed,
                        'account_id' => $chart->system(Account::PROFIT_DUE)->id, 'to_account_id' => $jamiya->account_id,
                    ]));
                }
            }

            return true;
        });
    }
}
