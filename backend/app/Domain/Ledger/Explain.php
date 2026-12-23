<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\AccountKind;
use App\Enums\OperationType as T;
use App\Models\Account;
use App\Support\Amount;
use Brick\Math\BigDecimal;

/** Says in one plain sentence what a transfer will do, so nobody has to know the accounting name for it. */
final class Explain
{
    /**
     * @param  list<array{account: Account, before: BigDecimal, change: BigDecimal, after: BigDecimal}>  $movements
     */
    public function transfer(T $type, OperationData $data, array $movements): string
    {
        $by = [];
        foreach ($movements as $movement) {
            $by[$movement['account']->id] = $movement;
        }
        $from = $by[$data->account_id];
        $to = $by[$data->to_account_id];
        $sent = $data->amount ?? BigDecimal::zero();
        $received = $to['account']->currency === $from['account']->currency ? $sent : $to['change']->abs();

        $text = __('explain.moves', [
            'out' => Amount::text($sent, $from['account']->currency), 'from' => $from['account']->name, 'to' => $to['account']->name,
            'in' => $to['account']->currency === $from['account']->currency ? '' : Amount::text($received, $to['account']->currency).' ',
        ]).'، '.$this->consequence($type, $from, $to, $by);
        if ($data->fee !== null && $data->fee->isPositive()) {
            $text .= '. '.__('explain.fee', ['fee' => Amount::text($data->fee, $from['account']->kind->isPersonalWallet() ? $from['account']->currency : $to['account']->currency)]);
        }

        return $text.'.';
    }

    /**
     * @param  array{account: Account, before: BigDecimal, change: BigDecimal, after: BigDecimal}  $from
     * @param  array{account: Account, before: BigDecimal, change: BigDecimal, after: BigDecimal}  $to
     * @param  array<int, array{account: Account, before: BigDecimal, change: BigDecimal, after: BigDecimal}>  $by
     */
    private function consequence(T $type, array $from, array $to, array $by): string
    {
        $debt = function (array $side): string {
            $after = $side['after'];
            $key = $after->isZero() ? 'settled' : ($after->isPositive() ? 'owes_me' : 'i_owe');

            return __("explain.$key", ['name' => $side['account']->name, 'amount' => Amount::text($after->abs(), $side['account']->currency)]);
        };

        return match ($type) {
            T::MyContribution => __('explain.contribution'),
            T::FundLoan => $debt(collect($by)->firstOrFail(fn (array $m): bool => $m['account']->kind === AccountKind::FundLoan)),
            T::PersonOut => $debt($to),
            T::PersonIn => $debt($from),
            T::JamiyaInstalment, T::ProfitToJamiya => __('explain.saving'),
            T::JamiyaPayout => $from['after']->isNegative() ? __('explain.payout_owed', ['amount' => Amount::text($from['after']->abs())]) : __('explain.payout'),
            T::ProjectDeposit => __('explain.stake'),
            default => __('explain.nothing'),
        };
    }
}
