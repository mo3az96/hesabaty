<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Domain\Ledger\Balances;
use App\Enums\AccountKind;
use App\Enums\OperationType;
use App\Models\Account;
use App\Models\Movement;
use App\Support\Decimal;

/** Who owes me, and whom I owe. */
final class People
{
    public function __construct(private readonly Balances $balances) {}

    /** @return list<array<string, mixed>> */
    public function all(): array
    {
        $balances = $this->balances->all();
        // A debt that was given up was not repaid.
        $moved = Movement::query()->toBase()->join('operations', 'operations.id', '=', 'movements.operation_id')->whereIn('account_id', Account::query()->where('is_loan', true)->select('id')->toBase())
            ->groupBy('account_id')->selectRaw('account_id, SUM(IF(type = ?, 0, GREATEST(amount, 0))) AS up, -SUM(IF(type = ?, 0, LEAST(amount, 0))) AS down', [OperationType::WriteOff->value, OperationType::WriteOff->value])->get()->keyBy('account_id');
        // What a loan was, whichever way it went, is told by its first movement.
        $first = Movement::query()->toBase()->whereIn('account_id', $moved->keys())->orderByDesc('date')->orderByDesc('id')->pluck('amount', 'account_id');

        return array_values(Account::query()->where('kind', AccountKind::Person)->whereNull('archived_at')->orderBy('sort')->orderBy('name')->get()
            ->map(function (Account $a) use ($balances, $moved, $first): array {
                $sums = $moved->get($a->id);
                [$lent, $repaid] = str_starts_with((string) ($first[$a->id] ?? ''), '-') ? ['down', 'up'] : ['up', 'down'];

                return [
                    'id' => $a->id, 'name' => $a->name, 'currency' => $a->currency, 'balance' => (string) ($balances[$a->id] ?? '0.00'),
                    'is_loan' => $a->is_loan, 'due_date' => $a->due_date?->format('Y-m-d'),
                    'loan' => $sums === null ? null : ['amount' => (string) Decimal::money((string) $sums->{$lent}), 'repaid' => (string) Decimal::money((string) $sums->{$repaid})],
                ];
            })->all());
    }
}
