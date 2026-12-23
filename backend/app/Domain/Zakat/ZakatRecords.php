<?php

declare(strict_types=1);

namespace App\Domain\Zakat;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationData;
use App\Enums\OperationType;
use App\Models\Operation;
use App\Models\ZakatRecord;
use Illuminate\Support\Facades\DB;

final class ZakatRecords
{
    public function __construct(private readonly Zakat $zakat, private readonly Ledger $ledger) {}

    /**
     * Freezes today's calculation, with a first payment if there is one.
     *
     * @param  string  $seen  the amount due on my screen when I agreed to it
     * @param  array<string, mixed>|null  $payment
     */
    public function freeze(string $uuid, string $seen, ?array $payment, bool $acceptNegative): ZakatRecord
    {
        return DB::transaction(function () use ($uuid, $seen, $payment, $acceptNegative): ZakatRecord {
            Chart::locked();
            if ($saved = ZakatRecord::query()->where('uuid', $uuid)->first()) {
                return $saved;
            }
            $year = Hijri::of(today()->format('Y-m-d'))['year'];
            $this->yearIsFree($year);
            $now = $this->zakat->now();
            if ($now['due'] === null) {
                throw Chart::error('due', 'zakat.no_price');
            }
            if ($now['due'] !== $seen) {
                throw Chart::error('due', 'zakat.changed');
            }
            $record = ZakatRecord::query()->create(['uuid' => $uuid, 'hijri_year' => $year, 'date' => today()->format('Y-m-d'), 'due' => $now['due'], 'snapshot' => $now]);
            if ($payment !== null) {
                $this->pay($record, $payment, $acceptNegative);
            }

            return $record;
        });
    }

    /** @param array<string, mixed> $payment */
    public function pay(ZakatRecord $record, array $payment, bool $acceptNegative): Operation
    {
        return $this->ledger->record(OperationData::from([...$payment, 'type' => OperationType::ZakatPayment, 'zakat_record_id' => $record->id]), $acceptNegative);
    }

    /** @param array{uuid?: string, hijri_year: int, due: string, paid_before: string, date?: string|null} $input */
    public function byHand(array $input, ?ZakatRecord $record = null): ZakatRecord
    {
        return DB::transaction(function () use ($input, $record): ZakatRecord {
            Chart::locked();
            if ($record === null && $saved = ZakatRecord::query()->where('uuid', $input['uuid'] ?? '')->first()) {
                return $saved;
            }
            $this->yearIsFree($input['hijri_year'], $record);
            $record ??= new ZakatRecord(['by_hand' => true]);
            $record->fill($input)->save();

            return $record;
        });
    }

    /** Payments are real spending, so they have to be dealt with first. */
    public function delete(ZakatRecord $record): void
    {
        DB::transaction(function () use ($record): void {
            Chart::locked();
            if ($record->payments()->exists()) {
                throw Chart::error('record', 'zakat.has_payments');
            }
            Operation::withTrashed()->where('zakat_record_id', $record->id)->update(['zakat_record_id' => null]);
            $record->delete();
        });
    }

    private function yearIsFree(int $year, ?ZakatRecord $except = null): void
    {
        if (ZakatRecord::query()->where('hijri_year', $year)->when($except, fn ($query) => $query->whereKeyNot($except?->id))->exists()) {
            throw Chart::error('hijri_year', 'zakat.year_taken', ['year' => (string) $year]);
        }
    }
}
