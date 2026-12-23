<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType;
use App\Models\Category;
use App\Models\Effect;
use App\Models\Operation;
use App\Models\Person;
use App\Support\ArabicText;
use App\Support\Decimal;
use Illuminate\Database\Eloquent\Builder;

/** The history screen: filters that can be combined, and what the results add up to. */
final class OperationSearch
{
    private const GROUPS = [
        'expense' => [OperationType::Expense, OperationType::HouseExpense, OperationType::ZakatPayment, OperationType::MyContribution],
        'income' => [OperationType::Income, OperationType::HouseContribution, OperationType::Profit, OperationType::Distribution],
        'other' => [OperationType::Adjustment, OperationType::Opening, OperationType::WriteOff, OperationType::GoldBuy, OperationType::GoldSell],
    ];

    /**
     * @param  array<string, mixed>  $f
     * @return Builder<Operation>
     */
    public function query(array $f): Builder
    {
        $amount = "CAST(JSON_VALUE(payload, '$.amount') AS DECIMAL(15,2))";

        return Operation::query()
            ->when($f['q'] ?? null, fn (Builder $query, string $q) => $this->matching($query, $q))
            ->when($f['group'] ?? null, fn (Builder $query, string $group) => $group === 'transfer'
                ? $query->whereIn('type', array_filter(OperationType::cases(), fn (OperationType $t): bool => $t->isTransfer()))
                : $query->whereIn('type', self::GROUPS[$group]))
            ->when($f['scope'] ?? null, fn (Builder $query, string $scope) => $query->whereHas('effects', fn (Builder $e) => $e->where('scope', $scope)
                // Within the scope: what counted there as income, or as spending.
                ->when($f['direction'] ?? null, fn (Builder $e, string $direction) => $e->where('direction', $direction))))
            ->when($f['category_id'] ?? null, fn (Builder $query, string $id) => $id === 'none'
                ? $query->whereNull('category_id')->whereIn('type', [OperationType::Expense, OperationType::Income, OperationType::HouseExpense])
                : $query->where(fn (Builder $either) => $either->where('category_id', $id)
                    // Such as the fee of a transfer.
                    ->orWhereHas('effects', fn (Builder $e) => $e->where('category_id', $id))))
            ->when($f['person_id'] ?? null, fn (Builder $query, $id) => $query->where(fn (Builder $either) => $either->where('person_id', $id)
                ->orWhereHas('movements', fn (Builder $m) => $m->whereIn('account_id', fn ($a) => $a->select('id')->from('accounts')->where('person_id', $id)))))
            ->when($f['account_id'] ?? null, fn (Builder $query, $id) => $query->whereHas('movements', fn (Builder $m) => $m->where('account_id', $id)))
            ->when($f['from'] ?? null, fn (Builder $query, string $date) => $query->where('date', '>=', $date))
            ->when($f['to'] ?? null, fn (Builder $query, string $date) => $query->where('date', '<=', $date))
            ->when($f['min'] ?? null, fn (Builder $query, string $min) => $query->whereRaw("ABS($amount) >= ?", [$min]))
            ->when($f['max'] ?? null, fn (Builder $query, string $max) => $query->whereRaw("ABS($amount) <= ?", [$max]));
    }

    /**
     * @param  Builder<Operation>  $query
     * @return array<string, array<string, string>>
     */
    public function totals(Builder $query): array
    {
        $totals = ['personal' => ['income' => '0.00', 'expense' => '0.00'], 'household' => ['income' => '0.00', 'expense' => '0.00']];
        $rows = Effect::query()->toBase()->whereIn('operation_id', $query->clone()->select('operations.id')->toBase())
            ->groupBy('scope', 'direction')->selectRaw('scope, direction, SUM(amount) AS total')->get();
        foreach ($rows as $row) {
            $totals[$row->scope][$row->direction] = (string) Decimal::money((string) $row->total);
        }

        return $totals;
    }

    /** @param Builder<Operation> $query */
    private function matching(Builder $query, string $q): void
    {
        foreach (explode(' ', ArabicText::key($q)) as $word) {
            $like = '%'.addcslashes($word, '%_\\').'%';
            $query->where(fn (Builder $any) => $any->where('search_key', 'like', $like)
                ->orWhereIn('category_id', Category::query()->select('id')->where('name_key', 'like', $like))
                ->orWhereIn('person_id', Person::query()->select('id')->where('name_key', 'like', $like)));
        }
    }
}
