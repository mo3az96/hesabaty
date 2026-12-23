<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Enums\OperationType;
use App\Models\Account;
use App\Models\Movement;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;

/** My stake in the project, as the deposits it is made of. */
final class Stake
{
    private const MONTHS_BEFORE_EARNING = 2;

    /** @return list<array{date: string, amount: BigDecimal, earns_from: string}> what is still in the project on a date */
    public function deposits(string $on): array
    {
        $movements = Movement::query()->toBase()
            ->join('operations', 'operations.id', '=', 'movements.operation_id')->join('accounts', 'accounts.id', '=', 'movements.account_id')
            ->where('accounts.system_key', Account::PROJECT)->where('movements.date', '<=', $on)
            ->orderBy('movements.date')->orderBy('movements.id')->get(['movements.date', 'movements.amount', 'operations.type']);

        $deposits = [];
        foreach ($movements as $movement) {
            $amount = BigDecimal::of((string) $movement->amount);
            if ($amount->isPositive()) {
                $deposits[] = [
                    'date' => $movement->date, 'amount' => $amount,
                    // What was there from the start earns already; anything added has to wait.
                    'earns_from' => $movement->type === OperationType::Opening->value
                        ? $movement->date
                        : CarbonImmutable::parse($movement->date)->addMonthsNoOverflow(self::MONTHS_BEFORE_EARNING)->format('Y-m-d'),
                ];

                continue;
            }
            // A withdrawal comes out of the newest deposits first.
            $out = $amount->abs();
            while ($out->isPositive() && $deposits !== []) {
                $last = array_pop($deposits);
                if ($last['amount']->isGreaterThan($out)) {
                    $deposits[] = [...$last, 'amount' => $last['amount']->minus($out)];
                    $out = BigDecimal::zero();
                } else {
                    $out = $out->minus($last['amount']);
                }
            }
        }

        return $deposits;
    }

    public function earning(string $on): BigDecimal
    {
        return array_reduce(
            array_filter($this->deposits($on), fn (array $d): bool => $d['earns_from'] <= $on),
            fn (BigDecimal $sum, array $d): BigDecimal => $sum->plus($d['amount']),
            Decimal::money(0),
        );
    }

    public function firstDay(): ?string
    {
        return Movement::query()->toBase()->join('accounts', 'accounts.id', '=', 'movements.account_id')
            ->where('accounts.system_key', Account::PROJECT)->min('movements.date');
    }
}
