<?php

declare(strict_types=1);

namespace App\Domain\Household;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\Months;
use App\Domain\Ledger\OperationData;
use App\Enums\Direction;
use App\Enums\OperationType;
use App\Enums\Scope;
use App\Models\Account;
use App\Models\Contributor;
use App\Models\Effect;
use App\Models\Month;
use App\Models\Operation;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;

final class Household
{
    public function __construct(
        private readonly Ledger $ledger,
        private readonly Balances $balances,
        private readonly Months $months,
        private readonly Weeks $weeks,
    ) {}

    /**
     * Who has paid what this month. My own share is whatever I contributed, from any screen.
     *
     * @return list<array{contributor: Contributor, received: BigDecimal}>
     */
    public function contributions(Month $month): array
    {
        $rows = Effect::query()->toBase()->join('operations', 'operations.id', '=', 'effects.operation_id')
            ->where('effects.scope', Scope::Household->value)->where('effects.direction', Direction::Income->value)
            ->whereIn('operations.type', [OperationType::MyContribution->value, OperationType::HouseContribution->value])
            ->where('effects.date', '>=', $month->start_date->format('Y-m-d'))
            ->when($this->months->lastDay($month), fn ($query, string $last) => $query->where('effects.date', '<=', $last))
            ->groupBy('operations.type', 'operations.contributor_id')
            ->selectRaw('operations.type, operations.contributor_id, SUM(effects.amount) AS total')->get();

        $list = [];
        foreach (Contributor::query()->orderByDesc('is_me')->orderBy('id')->get() as $contributor) {
            $received = Decimal::money(0);
            foreach ($rows as $row) {
                $mine = $row->type === OperationType::MyContribution->value;
                if ($mine ? $contributor->is_me : $row->contributor_id === $contributor->id) {
                    $received = $received->plus((string) $row->total);
                }
            }
            if ($contributor->archived_at === null || ! $received->isZero()) {
                $list[] = ['contributor' => $contributor, 'received' => $received];
            }
        }

        return $list;
    }

    /**
     * What the month's weeks cost against what is expected to come in. It only tells; covering a gap is the owner's decision.
     *
     * @param  list<Week>  $weeks
     * @return array{cost: BigDecimal, expected: BigDecimal, difference: BigDecimal, carried: BigDecimal, missing: BigDecimal}|null null until there is a budget
     */
    public function plan(Month $month, array $weeks): ?array
    {
        $cost = Decimal::money(0);
        foreach ($weeks as $week) {
            if ($week->budget === null) {
                return null;
            }
            $cost = $cost->plus($week->budget);
        }
        $expected = Contributor::query()->whereNull('archived_at')->get()
            ->reduce(fn (BigDecimal $sum, Contributor $c): BigDecimal => $sum->plus($c->amount), Decimal::money(0));

        $before = $this->balances->all($month->start_date->copy()->subDay()->format('Y-m-d'));
        $opening = Operation::query()->where('type', OperationType::Opening)->where('date', '>=', $month->start_date->format('Y-m-d'))->with('movements')->get()->pluck('movements')->flatten();
        $carried = Decimal::money(0);
        foreach (Account::query()->whereIn('system_key', [Account::HOUSE_DRAWER, Account::HOUSE_WEEK])->pluck('id') as $id) {
            $carried = $carried->plus($before[$id] ?? 0);
            // Money the fund already had when the app was first filled in.
            foreach ($opening->where('account_id', $id) as $movement) {
                $carried = $carried->plus($movement->amount);
            }
        }

        // What the fund already had covers a shortfall first. A fund that was itself below zero covers nothing, and adds nothing.
        $missing = $cost->minus($expected)->minus($carried->isPositive() ? $carried : 0);

        return [
            'cost' => $cost, 'expected' => $expected, 'difference' => $expected->minus($cost), 'carried' => $carried,
            'missing' => Decimal::money($missing->isPositive() ? $missing : 0),
        ];
    }

    public function week(string $start): Week
    {
        $month = $this->months->on($start);
        foreach ($month ? $this->weeks->of($month) : [] as $week) {
            if ($week->start === $start) {
                return $week;
            }
        }
        throw Chart::error('week', 'week_unknown');
    }

    /**
     * Takes the week's money out of the drawer. What is left of the week before stays in hand, or goes back first.
     *
     * @return list<Operation>
     */
    public function startWeek(string $uuid, Week $week, BigDecimal $amount, bool $returnLeftover, bool $acceptNegative): array
    {
        return DB::transaction(function () use ($uuid, $week, $amount, $returnLeftover, $acceptNegative): array {
            $chart = Chart::locked();
            [$drawer, $wallet] = [$chart->system(Account::HOUSE_DRAWER)->id, $chart->system(Account::HOUSE_WEEK)->id];
            $move = fn (string $step, int $from, int $to, BigDecimal $much): OperationData => OperationData::from([
                'uuid' => Uuid::uuid5($uuid, $step)->toString(), 'type' => OperationType::HouseMove, 'account_id' => $from, 'to_account_id' => $to,
                'amount' => $much, 'date' => max($week->start, min($week->end, today()->format('Y-m-d'))),
            ]);

            $moves = [];
            $left = $this->balances->of($wallet);
            if ($returnLeftover && $left->isPositive()) {
                $moves[] = $move('return', $wallet, $drawer, $left);
            }
            $moves[] = $move('start', $drawer, $wallet, $amount);

            return $this->ledger->recordTogether($moves, $acceptNegative);
        });
    }
}
