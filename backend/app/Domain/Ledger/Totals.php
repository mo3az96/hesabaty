<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\Direction;
use App\Enums\Scope;
use App\Models\Effect;
use App\Models\Month;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/** Income and spending of a period, in EGP. */
final class Totals
{
    public function __construct(private readonly Months $months) {}

    /** @return array{income: BigDecimal, expense: BigDecimal, left: BigDecimal} */
    public function between(Scope $scope, string $from, ?string $to): array
    {
        $sums = Effect::query()->toBase()
            ->where('scope', $scope->value)->where('date', '>=', $from)
            ->when($to, fn ($query) => $query->where('date', '<=', $to))
            ->groupBy('direction')->selectRaw('direction, SUM(amount) AS total')
            ->pluck('total', 'direction');
        $income = Decimal::money((string) ($sums[Direction::Income->value] ?? '0'));
        $expense = Decimal::money((string) ($sums[Direction::Expense->value] ?? '0'));

        return ['income' => $income, 'expense' => $expense, 'left' => $income->minus($expense)];
    }

    /** @return array{income: BigDecimal, expense: BigDecimal, left: BigDecimal} */
    public function of(Month $month, Scope $scope = Scope::Personal): array
    {
        return $this->between($scope, $month->start_date->format('Y-m-d'), $this->months->lastDay($month));
    }
}
