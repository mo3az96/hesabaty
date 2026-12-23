<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType;
use App\Models\Account;
use App\Models\Operation;
use App\Support\Amount;
use App\Support\ArabicText;
use Brick\Math\BigDecimal;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/** The only writer of operations, movements and effects. */
final class Ledger
{
    public function __construct(private readonly OperationRules $rules, private readonly Balances $balances) {}

    /** Sending the same UUID again returns what the first one saved, even if it was deleted since. */
    public function record(OperationData $data, bool $acceptNegative = false): Operation
    {
        try {
            return DB::transaction(function () use ($data, $acceptNegative): Operation {
                $chart = Chart::locked();

                return $this->find($data->uuid) ?? $this->write(new Operation(['uuid' => $data->uuid]), $data, $chart, $acceptNegative);
            });
        } catch (UniqueConstraintViolationException $e) {
            return $this->find($data->uuid) ?? throw $e;
        }
    }

    /**
     * Several operations that make sense only together, such as a payday.
     *
     * @param  list<OperationData>  $all
     * @return list<Operation>
     */
    public function recordTogether(array $all, bool $acceptNegative = false): array
    {
        return DB::transaction(fn (): array => array_map(fn (OperationData $data): Operation => $this->record($data, $acceptNegative), $all));
    }

    /**
     * What saving would do, without saving it.
     *
     * @return array{type: OperationType, movements: list<array{account: Account, before: BigDecimal, change: BigDecimal, after: BigDecimal}>, effects: list<array<string, mixed>>, settled: array<string, mixed>, warnings: list<string>}
     */
    public function preview(OperationData $data, ?Operation $replacing = null): array
    {
        DB::beginTransaction();
        try {
            $chart = Chart::locked();
            if ($replacing !== null) {
                $this->clear($replacing);
            }
            $draft = $this->rules->build($data, $chart, $this->balances);
            $movements = [];
            foreach ($draft->movements as $accountId => $change) {
                $before = $this->balances->of($accountId);
                $movements[] = ['account' => $chart->account($accountId), 'before' => $before, 'change' => $change, 'after' => $before->plus($change)];
            }

            return ['type' => $draft->type, 'movements' => $movements, 'effects' => $draft->effects, 'settled' => $draft->settled, 'warnings' => array_map($this->negative(...), $this->below($draft, $chart))];
        } finally {
            DB::rollBack();
        }
    }

    public function change(Operation $operation, OperationData $data, int $version, bool $acceptNegative = false): Operation
    {
        return DB::transaction(function () use ($operation, $data, $version, $acceptNegative): Operation {
            $chart = Chart::locked();
            $current = $this->current($operation, $version);
            $this->clear($current);

            return $this->write($current, $data->with([
                'uuid' => $current->uuid,
                // A form that does not show these links must not break them.
                'fixed_item_id' => $data->fixed_item_id ?? $current->fixed_item_id,
                'contributor_id' => $data->contributor_id ?? $current->contributor_id,
                'zakat_record_id' => $data->zakat_record_id ?? $current->zakat_record_id,
            ]), $chart, $acceptNegative);
        });
    }

    public function delete(Operation $operation, int $version): void
    {
        DB::transaction(function () use ($operation, $version): void {
            Chart::locked();
            $current = $this->current($operation, $version);
            $this->clear($current);
            $current->increment('version');
            $current->delete();
        });
    }

    /** Undo of a delete: the rows are built again from what was entered. */
    public function restore(Operation $operation): Operation
    {
        return DB::transaction(function () use ($operation): Operation {
            $chart = Chart::locked();
            $current = Operation::withTrashed()->findOrFail($operation->id);
            if (! $current->trashed()) {
                return $current;
            }
            $current->restore();

            return $this->write($current, $this->entered($current), $chart, acceptNegative: true);
        });
    }

    public function entered(Operation $operation): OperationData
    {
        return OperationData::from([
            ...$operation->payload,
            'uuid' => $operation->uuid, 'type' => $operation->type, 'date' => $operation->date->format('Y-m-d'),
            'description' => $operation->description, 'note' => $operation->note,
        ]);
    }

    private function find(string $uuid): ?Operation
    {
        return Operation::withTrashed()->where('uuid', $uuid)->first();
    }

    private function current(Operation $operation, int $version): Operation
    {
        $current = Operation::query()->findOrFail($operation->id);

        return $current->version === $version ? $current : throw new StaleOperation;
    }

    /** Takes away everything the operation did. Gold that has since been sold cannot be taken back. */
    private function clear(Operation $operation): void
    {
        if ($operation->goldLot()->whereHas('pieces.sales')->exists()) {
            throw Chart::error('pieces', 'gold_already_sold');
        }
        $operation->movements()->delete();
        $operation->effects()->delete();
        $operation->goldSales()->delete();
        $operation->goldLot()->delete();
    }

    private function write(Operation $operation, OperationData $data, Chart $chart, bool $acceptNegative): Operation
    {
        $draft = $this->rules->build($data, $chart, $this->balances);
        if (! $acceptNegative && ($below = $this->below($draft, $chart)) !== []) {
            throw new NegativeBalance(array_map($this->negative(...), $below), array_map(
                fn (array $b): array => ['account_id' => $b['account']->id, 'amount' => (string) $b['after']->abs()], $below,
            ));
        }
        $data = $data->with($draft->settled);

        $operation->fill([
            'type' => $draft->type,
            'date' => $data->date,
            'description' => $data->description,
            'description_key' => $data->description === null ? null : ArabicText::key($data->description),
            'search_key' => ArabicText::key("{$data->description} {$data->note}"),
            'category_id' => $draft->categoryId,
            'person_id' => $data->person_id,
            'fixed_item_id' => $data->fixed_item_id,
            'contributor_id' => $data->contributor_id,
            'zakat_record_id' => $data->zakat_record_id,
            'note' => $data->note,
            'payload' => $data->payload(),
            'version' => $operation->exists ? $operation->version + 1 : 1,
        ])->save();

        $on = ['date' => $data->date];
        foreach ($draft->movements as $accountId => $amount) {
            if (! $amount->isZero()) {
                $operation->movements()->create([...$on, 'account_id' => $accountId, 'amount' => $amount]);
            }
        }
        $operation->effects()->createMany(array_map(fn (array $effect): array => [...$on, ...$effect], $draft->effects));
        if ($draft->lot !== null) {
            $operation->goldLot()->create([...$on, 'cost' => $draft->lot['cost'], 'storage_place' => $draft->lot['storage_place']])
                ->pieces()->createMany($draft->lot['pieces']);
        }
        $operation->goldSales()->createMany(array_map(fn (array $sale): array => [...$on, ...$sale], $draft->goldSales));

        return $operation;
    }

    /** @return list<array{account: Account, after: BigDecimal}> the wallets it would take below zero */
    private function below(Draft $draft, Chart $chart): array
    {
        $balances = $this->balances->all();
        $below = [];
        foreach ($draft->movements as $accountId => $amount) {
            $account = $chart->account($accountId);
            $after = ($balances[$accountId] ?? BigDecimal::zero())->plus($amount);
            if ($account->kind->isCash() && $amount->isNegative() && $after->isNegative()) {
                $below[] = ['account' => $account, 'after' => $after];
            }
        }

        return $below;
    }

    /** @param array{account: Account, after: BigDecimal} $below */
    private function negative(array $below): string
    {
        return __('ledger.will_be_negative', ['account' => $below['account']->name, 'balance' => Amount::text($below['after'], $below['account']->currency)]);
    }
}
