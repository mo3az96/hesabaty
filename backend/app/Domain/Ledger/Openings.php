<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType;
use App\Models\Account;
use App\Models\Operation;
use App\Models\Setting;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** What every account held on the first day. One opening balance per account, which can be corrected at any time. */
final class Openings
{
    public function __construct(private readonly Ledger $ledger) {}

    /** The first of the month that is about to start, or that has just started. */
    public static function date(): string
    {
        $today = today();

        return Setting::read('opening_date')
            ?? ($today->day > 15 ? $today->startOfMonth()->addMonth() : $today->startOfMonth())->format('Y-m-d');
    }

    public function set(Account $account, ?BigDecimal $amount, ?string $uuid = null): void
    {
        DB::transaction(function () use ($account, $amount, $uuid): void {
            Chart::locked();
            $current = $this->all()->get($account->id);
            if ($amount === null || $amount->isZero()) {
                if ($current !== null) {
                    $this->ledger->delete($current, $current->version);
                }

                return;
            }
            // Settled with the first balance: the default moves on with the calendar.
            Setting::write('opening_date', self::date());
            if ($current === null) {
                $this->ledger->record(OperationData::from([
                    'uuid' => $uuid ?? (string) Str::uuid(), 'type' => OperationType::Opening, 'date' => self::date(), 'account_id' => $account->id, 'amount' => $amount,
                ]));
            } elseif (! BigDecimal::of($current->payload['amount'])->isEqualTo($amount)) {
                $this->ledger->change($current, $this->ledger->entered($current)->with(['amount' => $amount]), $current->version);
            }
        });
    }

    /** All openings happen on one day, so moving it moves them all. */
    public function moveTo(string $date): void
    {
        DB::transaction(function () use ($date): void {
            Setting::write('opening_date', $date);
            foreach ($this->all() as $operation) {
                if ($operation->date->format('Y-m-d') !== $date) {
                    $this->ledger->change($operation, $this->ledger->entered($operation)->with(['date' => $date]), $operation->version);
                }
            }
        });
    }

    /** @return Collection<int, Operation> by account id */
    public function all(): Collection
    {
        return Operation::query()->where('type', OperationType::Opening)->orderBy('id')->get()->keyBy(fn (Operation $o): int => $o->payload['account_id']);
    }
}
