<?php

declare(strict_types=1);

namespace App\Domain\Reports;

use App\Domain\Ledger\Months;
use App\Domain\Ledger\Totals;
use App\Enums\Direction;
use App\Enums\Scope;
use App\Models\Category;
use App\Models\Effect;
use App\Models\Month;
use App\Models\Person;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Database\Query\Builder;

/** One month of my money or the household's, beside the month before it. */
final class MonthReport
{
    private const TREND = 6;

    private const TOP = 10;

    public function __construct(private readonly Months $months, private readonly Totals $totals) {}

    /** @return array<string, mixed> */
    public function of(Month $month, Scope $scope): array
    {
        $start = $month->start_date->format('Y-m-d');
        $trend = Month::query()->where('start_date', '<=', $start)->orderByDesc('start_date')->limit(self::TREND)->get()->reverse()->values();
        $previous = $trend->count() > 1 ? $trend[$trend->count() - 2] : null;
        $expense = $this->effects($month, $scope, Direction::Expense);
        $fixed = Decimal::money((string) $expense->clone()->whereNotNull('operations.fixed_item_id')->sum('effects.amount'));
        $totals = $this->totals->of($month, $scope);

        return [
            'totals' => array_map('strval', $totals),
            'previous' => $previous ? ['label' => $previous->label, ...array_map('strval', $this->totals->of($previous, $scope))] : null,
            'expense_categories' => $this->categories($month, $previous, $scope, Direction::Expense),
            'income_categories' => $this->categories($month, $previous, $scope, Direction::Income),
            'people' => $this->people($expense),
            'descriptions' => $this->descriptions($expense),
            'fixed' => (string) $fixed,
            'variable' => (string) $totals['expense']->minus($fixed),
            'trend' => $trend->map(fn (Month $m): array => ['id' => $m->id, 'label' => $m->label, ...array_map('strval', $this->totals->of($m, $scope))])->all(),
        ];
    }

    private function effects(Month $month, Scope $scope, Direction $direction): Builder
    {
        return Effect::query()->toBase()->join('operations', 'operations.id', '=', 'effects.operation_id')
            ->where('effects.scope', $scope->value)->where('effects.direction', $direction->value)
            ->where('effects.date', '>=', $month->start_date->format('Y-m-d'))
            ->when($this->months->lastDay($month), fn (Builder $query, string $last) => $query->where('effects.date', '<=', $last));
    }

    /** @return list<array{id: int|null, name: string|null, amount: string, previous: string}> the biggest first; without a name it is uncategorised */
    private function categories(Month $month, ?Month $previous, Scope $scope, Direction $direction): array
    {
        $sums = fn (?Month $of): array => $of === null ? [] : $this->effects($of, $scope, $direction)->groupBy('effects.category_id')
            ->selectRaw('COALESCE(effects.category_id, 0) AS id, SUM(effects.amount) AS total')->pluck('total', 'id')->all();
        [$now, $before] = [$sums($month), $sums($previous)];
        $names = Category::query()->pluck('name', 'id');

        $rows = array_map(fn (int $id): array => [
            'id' => $id ?: null, 'name' => $names[$id] ?? null,
            'amount' => (string) Decimal::money((string) ($now[$id] ?? '0')), 'previous' => (string) Decimal::money((string) ($before[$id] ?? '0')),
        ], array_keys($now + $before));
        usort($rows, fn (array $a, array $b): int => BigDecimal::of($b['amount'])->compareTo($a['amount']) ?: BigDecimal::of($b['previous'])->compareTo($a['previous']));

        return $rows;
    }

    /** @return list<array{id: int, name: string, amount: string}> what was spent on or for someone */
    private function people(Builder $expense): array
    {
        $names = Person::query()->pluck('name', 'id');

        return array_values($expense->clone()->whereNotNull('effects.person_id')->groupBy('effects.person_id')->orderByDesc('total')
            ->selectRaw('effects.person_id AS id, SUM(effects.amount) AS total')->get()
            ->map(fn (object $row): array => ['id' => (int) $row->id, 'name' => (string) $names[$row->id], 'amount' => (string) Decimal::money((string) $row->total)])->all());
    }

    /** @return list<array{name: string, times: int, amount: string}> */
    private function descriptions(Builder $expense): array
    {
        return array_values($expense->clone()->whereNotNull('operations.description_key')->groupBy('operations.description_key')
            ->orderByDesc('total')->orderBy('operations.description_key')->limit(self::TOP)
            ->selectRaw('MAX(operations.description) AS name, COUNT(*) AS times, SUM(effects.amount) AS total')->get()
            ->map(fn (object $row): array => ['name' => (string) $row->name, 'times' => (int) $row->times, 'amount' => (string) Decimal::money((string) $row->total)])->all());
    }
}
