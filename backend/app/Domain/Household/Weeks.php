<?php

declare(strict_types=1);

namespace App\Domain\Household;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Months;
use App\Enums\Direction;
use App\Enums\OperationType;
use App\Enums\Scope;
use App\Models\Account;
use App\Models\Effect;
use App\Models\HouseWeek;
use App\Models\Month;
use App\Models\Movement;
use App\Models\Setting;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;

/** Seven days at a time from the month's start. The next month cuts the last week short. */
final class Weeks
{
    public function __construct(private readonly Months $months, private readonly Balances $balances) {}

    public static function budget(): ?BigDecimal
    {
        $budget = Setting::read('weekly_budget');

        return $budget === null ? null : Decimal::money($budget);
    }

    /** @return list<Week> */
    public function of(Month $month): array
    {
        $today = today()->format('Y-m-d');
        // Payday can come later than expected; the days until it does still belong to this month.
        $last = $this->months->lastDay($month)
            ?? max($this->months->expectedLastDay($month), $this->months->on($today)?->id === $month->id ? $today : '');
        $first = $month->start_date->format('Y-m-d');

        $chosen = HouseWeek::query()->whereBetween('start_date', [$first, $last])->get()->keyBy(fn (HouseWeek $w): string => $w->start_date->format('Y-m-d'));
        $spent = $this->spentByDay($first, $last);
        $moved = $this->daysMoneyWasTaken($first, $last);
        $wallet = Account::query()->where('system_key', Account::HOUSE_WEEK)->firstOrFail()->id;

        $weeks = [];
        for ($start = CarbonImmutable::parse($first); $start->format('Y-m-d') <= $last; $start = $start->addDays(7)) {
            $from = $start->format('Y-m-d');
            $to = min($start->addDays(6)->format('Y-m-d'), $last);
            $days = (int) $start->diffInDays(CarbonImmutable::parse($to)) + 1;
            $mode = $chosen->get($from)->mode ?? ($days < 7 ? 'prorated' : 'full');
            $weeks[] = new Week(
                start: $from,
                end: $to,
                days: $days,
                mode: $mode,
                budget: $this->budgetOf($mode, $days, $chosen->get($from)?->budget),
                started: array_filter($moved, fn (string $day): bool => $day >= $from && $day <= $to) !== [],
                spent: array_reduce(
                    array_filter($spent, fn (string $day): bool => $day >= $from && $day <= $to, ARRAY_FILTER_USE_KEY),
                    fn (BigDecimal $sum, BigDecimal $day): BigDecimal => $sum->plus($day),
                    Decimal::money(0),
                ),
                left: match (true) {
                    $from > $today => null,
                    $to >= $today => $this->balances->of($wallet),
                    default => $this->balances->of($wallet, $to),
                },
                current: $from <= $today && $today <= $to,
            );
        }

        return $weeks;
    }

    private function budgetOf(string $mode, int $days, ?BigDecimal $custom): ?BigDecimal
    {
        $full = self::budget();

        return match (true) {
            $mode === 'custom' => $custom,
            $full === null => null,
            // Cash for a few days, so in whole pounds.
            $mode === 'prorated' => Decimal::money($full->multipliedBy($days)->dividedBy(7, 0, RoundingMode::HalfUp)),
            default => $full,
        };
    }

    /** @return array<string, BigDecimal> */
    private function spentByDay(string $from, string $to): array
    {
        return Effect::query()->toBase()->where('scope', Scope::Household->value)->where('direction', Direction::Expense->value)
            ->whereBetween('date', [$from, $to])->groupBy('date')->selectRaw('date, SUM(amount) AS total')->pluck('total', 'date')
            ->map(fn ($sum): BigDecimal => Decimal::money((string) $sum))->all();
    }

    /**
     * A week has been started once money went from the drawer to the week's wallet during it, from any screen.
     *
     * @return list<string>
     */
    private function daysMoneyWasTaken(string $from, string $to): array
    {
        return array_values(Movement::query()->toBase()
            ->join('operations', 'operations.id', '=', 'movements.operation_id')->join('accounts', 'accounts.id', '=', 'movements.account_id')
            ->where('operations.type', OperationType::HouseMove->value)->where('accounts.system_key', Account::HOUSE_WEEK)
            ->where('movements.amount', '>', 0)->whereBetween('movements.date', [$from, $to])
            ->pluck('movements.date')->all());
    }
}
