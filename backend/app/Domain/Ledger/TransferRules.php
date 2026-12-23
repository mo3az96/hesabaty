<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\AccountKind as K;
use App\Enums\Direction;
use App\Enums\OperationType as T;
use App\Enums\Scope;
use App\Models\Account;
use App\Models\Category;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/**
 * Money from one place to another. Every transfer is "from minus, to plus"; what it is called, and whether anything
 * is counted, follows from the two sides.
 */
final class TransferRules
{
    public function build(OperationData $data, Chart $chart): Draft
    {
        $from = $chart->account($data->account_id, 'account_id');
        $to = $chart->account($data->to_account_id, 'to_account_id');
        $type = $this->classify($from, $to, $data->as_loan);

        $draft = new Draft($type);
        [$out, $in, $rate] = $this->amounts($data, $chart, $from, $to);
        if ($rate !== null) {
            $draft->settled = ['to_amount' => (string) $in, 'rate' => (string) $rate];
        }
        $draft->move($from, $out->negated())->move($to, $in);

        // Between me and the household fund, the loan account always moves opposite to my wallet.
        if ($type === T::FundLoan) {
            $draft->move($chart->system(Account::FUND_LOAN), $from->kind === K::House ? $out->negated() : $in);
        }
        if ($type === T::MyContribution) {
            $draft->categoryId = $chart->category(Category::HOUSEHOLD);
            $draft->count(Scope::Personal, Direction::Expense, $in, $draft->categoryId);
            $draft->count(Scope::Household, Direction::Income, $in);
        }
        $this->fee($data, $chart, $draft, $from, $to);

        return $draft;
    }

    public function classify(Account $from, Account $to, ?bool $asLoan): T
    {
        [$a, $b] = [$from->kind, $to->kind];

        return match (true) {
            $from->id === $to->id => throw Chart::error('to_account_id', 'same_account'),
            $a === K::FundLoan, $b === K::FundLoan => throw Chart::error('to_account_id', 'fund_loan_direct'),
            $b === K::ProfitDue => throw Chart::error('to_account_id', 'profit_is_earned'),

            $a === K::House && $b === K::House => T::HouseMove,
            $a->isPersonalWallet() && $b === K::House => ($asLoan ?? throw Chart::error('as_loan', 'loan_or_contribution')) ? T::FundLoan : T::MyContribution,
            $a === K::House && $b->isPersonalWallet() => T::FundLoan,
            $a === K::House, $b === K::House => throw Chart::error('to_account_id', 'house_only_wallets'),

            $a->isPersonalWallet() && $b->isPersonalWallet() => $from->currency === $to->currency ? T::Transfer : T::Exchange,
            $a->isPersonalWallet() && $b === K::Person => T::PersonOut,
            $a === K::Person && $b->isPersonalWallet() => T::PersonIn,
            $b === K::Jamiya && $a === K::ProfitDue => T::ProfitToJamiya,
            $a === K::Jamiya && $b->isPersonalWallet() => T::JamiyaPayout,
            $a->isPersonalWallet() && $b === K::Jamiya => T::JamiyaInstalment,
            $a === K::ProfitDue && $b->isPersonalWallet() => T::ProfitReceived,
            $b === K::Project && ($a->isPersonalWallet() || $a === K::ProfitDue) => T::ProjectDeposit,
            $a === K::Project && $b->isPersonalWallet() => T::ProjectWithdrawal,
            // Someone settles with another person, or with the jam'iya, on my behalf.
            $a === K::Person && in_array($b, [K::Person, K::Jamiya], true), $a === K::ProfitDue && $b === K::Person => T::Transfer,

            $a === K::Jamiya, $a === K::Project => throw Chart::error('to_account_id', 'payout_to_wallet'),
            default => throw Chart::error('to_account_id', 'pair_not_allowed'),
        };
    }

    /** @return array{BigDecimal, BigDecimal, BigDecimal|null} what leaves, what arrives, and the rate between them */
    private function amounts(OperationData $data, Chart $chart, Account $from, Account $to): array
    {
        $out = OperationRules::positive($data->amount);
        if ($from->currency === $to->currency) {
            return [$out, $out, null];
        }

        if ($data->to_amount !== null) {
            // Both sides are known, so they decide the rate.
            $in = OperationRules::positive($data->to_amount, 'to_amount');

            return [$out, $in, $from->isForeign() ? Decimal::quotient($in, $out, Decimal::RATE) : Decimal::quotient($out, $in, Decimal::RATE)];
        }
        $rate = $chart->rate($data);
        $in = OperationRules::positive($from->isForeign() ? Decimal::product($out, $rate) : Decimal::quotient($out, $rate), 'to_amount');

        return [$out, $in, $rate];
    }

    private function fee(OperationData $data, Chart $chart, Draft $draft, Account $from, Account $to): void
    {
        if ($data->fee === null || $data->fee->isZero()) {
            return;
        }
        $fee = OperationRules::positive($data->fee, 'fee');
        $payer = match (true) {
            $from->kind->isPersonalWallet() => $from,
            $to->kind->isPersonalWallet() => $to,
            default => throw Chart::error('fee', 'fee_needs_wallet'),
        };
        $draft->move($payer, $fee->negated());
        $rate = $payer->isForeign() ? ($draft->settled['rate'] ?? null) ?? (string) $chart->rate($data) : '1';
        if ($payer->isForeign()) {
            $draft->settled['rate'] = $rate;
        }
        $draft->count(Scope::Personal, Direction::Expense, Decimal::product($fee, BigDecimal::of($rate)), $chart->category(Category::FEES));
    }
}
