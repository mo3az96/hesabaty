<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType;
use App\Models\Operation;
use Illuminate\Support\Collection;

/** What the user usually does, offered back so it can be repeated with one tap. */
final class Habits
{
    /**
     * Known descriptions, most used first, each with what it was last saved with.
     *
     * @return list<array<string, mixed>>
     */
    public function descriptions(): array
    {
        $types = [OperationType::Expense, OperationType::HouseExpense, OperationType::Income];
        $used = Operation::query()->toBase()->whereNull('deleted_at')->whereIn('type', array_column($types, 'value'))->whereNotNull('description_key')
            ->groupBy('type', 'description_key')
            ->selectRaw('MAX(id) AS last_id, COUNT(*) AS times')
            // A category given once is remembered, even if the latest entry was saved without one.
            ->selectRaw('MAX(CASE WHEN category_id IS NOT NULL THEN id END) AS categorised_id')
            ->orderByDesc('times')->orderByDesc('last_id')->limit(500)->get();
        $operations = Operation::query()->findMany($used->pluck('last_id')->merge($used->pluck('categorised_id'))->filter()->unique())->keyBy('id');

        return array_values($used->map(function (object $row) use ($operations): array {
            $last = $operations[$row->last_id];

            return [
                'type' => $last->type->value, 'description' => $last->description, 'times' => (int) $row->times,
                'category_id' => $row->categorised_id ? $operations[$row->categorised_id]->category_id : null,
                'person_id' => $last->person_id, 'account_id' => $last->payload['account_id'] ?? null, 'amount' => $last->payload['amount'] ?? null,
            ];
        })->all());
    }

    /**
     * The pairs I move money between most, with the amounts used lately. Not what the profit pays by itself every month.
     *
     * @return list<array{from: int, to: int, amounts: list<string>, as_loan: bool|null}>
     */
    public function transfers(): array
    {
        return array_values(Operation::query()
            ->whereIn('type', array_filter(OperationType::cases(), fn (OperationType $t): bool => $t->isTransfer() && $t !== OperationType::ProfitToJamiya))
            ->orderByDesc('id')->limit(200)->get()
            ->groupBy(fn (Operation $o): string => $o->payload['account_id'].'-'.$o->payload['to_account_id'])
            ->sortByDesc(fn (Collection $group): int => $group->count())
            ->take(12)
            ->map(fn (Collection $group): array => [
                'from' => $group->first()->payload['account_id'], 'to' => $group->first()->payload['to_account_id'],
                'amounts' => array_values($group->map(fn (Operation $o): string => $o->payload['amount'])->unique()->take(3)->all()),
                'as_loan' => $group->first()->payload['as_loan'] ?? null,
            ])->all());
    }
}
