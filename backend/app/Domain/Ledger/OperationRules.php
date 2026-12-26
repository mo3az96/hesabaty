<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\AccountKind as K;
use App\Enums\Direction;
use App\Enums\OperationType as T;
use App\Enums\Scope;
use App\Models\Account;
use App\Models\Category;
use App\Models\FixedItem;
use App\Models\Operation;
use App\Models\ZakatRecord;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/** The accounting table: what every operation does to the balances, and what it counts as. */
final class OperationRules
{
    public function __construct(private readonly TransferRules $transfers, private readonly GoldRules $gold) {}

    public function build(OperationData $data, Chart $chart, Balances $balances): Draft
    {
        if ($data->type->isTransfer()) {
            return $this->transfers->build($data, $chart);
        }

        return match ($data->type) {
            T::Expense => $this->expense($data, $chart, $data->category_id),
            T::ZakatPayment => $this->zakat($data, $chart),
            T::Income => $this->income($data, $chart),
            T::HouseExpense => $this->houseExpense($data, $chart),
            T::HouseContribution => $this->houseContribution($data, $chart),
            T::Adjustment => $this->adjustment($data, $chart, $balances),
            T::Opening => $this->opening($data, $chart),
            T::WriteOff => $this->writeOff($data, $chart),
            T::Profit => $this->profit($data, $chart),
            T::Distribution => $this->distribution($data, $chart),
            T::GoldBuy => $this->gold->buy($data, $chart),
            T::GoldSell => $this->gold->sell($data, $chart),
            default => throw new \LogicException("No rule for {$data->type->value}."),
        };
    }

    /** Paid from a wallet, or by a person for me: then I owe them. */
    private function expense(OperationData $data, Chart $chart, ?int $categoryId): Draft
    {
        $account = $chart->account($data->account_id);
        if (! $account->kind->isPersonalWallet() && $account->kind !== K::Person && ! $this->isPaidByProfit($data, $account)) {
            throw Chart::error('account_id', 'wallet_or_person');
        }
        $draft = new Draft($data->type);
        $draft->categoryId = $categoryId;
        $amount = self::positive($data->amount);

        return $draft->move($account, $amount->negated())
            ->count(Scope::Personal, Direction::Expense, $this->inEgp($amount, $account, $data, $chart, $draft), $categoryId, $data->person_id);
    }

    /** Only a fixed item marked so. One already recorded can still be corrected or brought back after the mark is taken off. */
    private function isPaidByProfit(OperationData $data, Account $account): bool
    {
        return $account->kind === K::ProfitDue && $data->type === T::Expense && $data->fixed_item_id !== null
            && (FixedItem::query()->whereKey($data->fixed_item_id)->where('fed_by_profit', true)->exists()
                || Operation::withTrashed()->where('uuid', $data->uuid)->where('fixed_item_id', $data->fixed_item_id)->where('payload->account_id', $account->id)->exists());
    }

    private function zakat(OperationData $data, Chart $chart): Draft
    {
        $draft = $this->expense($data, $chart, $chart->category(Category::ZAKAT));
        // Undoing a deleted payment after its year was removed: it is still spending.
        if ($data->zakat_record_id !== null && ! ZakatRecord::query()->whereKey($data->zakat_record_id)->exists()) {
            $draft->settled['zakat_record_id'] = null;
        }

        return $draft;
    }

    private function income(OperationData $data, Chart $chart): Draft
    {
        $account = $chart->account($data->account_id);
        if (! $account->kind->isPersonalWallet()) {
            throw Chart::error('account_id', 'wallet_only');
        }
        $draft = new Draft(T::Income);
        $draft->categoryId = $data->category_id;
        $amount = self::positive($data->amount);

        return $draft->move($account, $amount)
            ->count(Scope::Personal, Direction::Income, $this->inEgp($amount, $account, $data, $chart, $draft), $data->category_id, $data->person_id);
    }

    /** From the fund's cash. From my own wallet it is spending by the fund that the fund now owes me. */
    private function houseExpense(OperationData $data, Chart $chart): Draft
    {
        $account = $chart->account($data->account_id);
        $draft = new Draft(T::HouseExpense);
        $draft->categoryId = $data->category_id;
        $amount = self::positive($data->amount);
        $egp = $this->inEgp($amount, $account, $data, $chart, $draft);

        $draft->move($account, $amount->negated());
        if ($account->kind->isPersonalWallet()) {
            $draft->move($chart->system(Account::FUND_LOAN), $egp);
        } elseif ($account->kind !== K::House) {
            throw Chart::error('account_id', 'house_or_wallet');
        }

        return $draft->count(Scope::Household, Direction::Expense, $egp, $data->category_id, $data->person_id);
    }

    /** Someone else's share. Mine is a transfer out of my wallet. */
    private function houseContribution(OperationData $data, Chart $chart): Draft
    {
        $amount = self::positive($data->amount);

        return (new Draft(T::HouseContribution))->move($chart->system(Account::HOUSE_DRAWER), $amount)
            ->count(Scope::Household, Direction::Income, $amount, null, $data->person_id);
    }

    private function adjustment(OperationData $data, Chart $chart, Balances $balances): Draft
    {
        $account = $chart->account($data->account_id);
        if (! $account->kind->isCash()) {
            throw Chart::error('account_id', 'wallet_only');
        }
        $draft = new Draft(T::Adjustment);
        $difference = $data->actual !== null
            ? Decimal::money($data->actual)->minus($balances->of($account->id))
            : Decimal::money($data->amount ?? throw Chart::error('actual', 'amount_required'));
        if ($difference->isZero()) {
            throw Chart::error('actual', 'already_right');
        }
        // From here on the difference is what is recorded: a later edit must not measure against another day's balance.
        $draft->settled = ['amount' => (string) $difference, 'actual' => null];

        [$direction, $key] = $difference->isPositive() ? [Direction::Income, Category::UNRECORDED_INCOME] : [Direction::Expense, Category::UNRECORDED];
        $draft->categoryId = $chart->category($key);

        return $draft->move($account, $difference)->count(
            $account->kind === K::House ? Scope::Household : Scope::Personal,
            $direction,
            $this->inEgp($difference->abs(), $account, $data, $chart, $draft),
            $draft->categoryId,
        );
    }

    /** What an account held on the first day. May be negative: money I owe. */
    private function opening(OperationData $data, Chart $chart): Draft
    {
        $account = $chart->account($data->account_id);
        $amount = Decimal::money($data->amount ?? throw Chart::error('amount', 'amount_required'));
        if ($amount->isNegative() && ($account->kind->isCash() || $account->kind === K::Project || $account->kind === K::ProfitDue)) {
            throw Chart::error('amount', 'not_negative');
        }
        // One per account, or undoing a deletion could count the same money twice.
        if (Operation::query()->where('type', T::Opening)->where('payload->account_id', $account->id)->where('uuid', '!=', $data->uuid)->exists()) {
            throw Chart::error('account_id', 'opening_exists');
        }

        return (new Draft(T::Opening))->move($account, $amount);
    }

    /** A loan that will not come back is my loss; one I am let off is my gain. */
    private function writeOff(OperationData $data, Chart $chart): Draft
    {
        $account = $chart->account($data->account_id);
        if ($account->kind !== K::Person) {
            throw Chart::error('account_id', 'person_only');
        }
        $amount = Decimal::money($data->amount ?? throw Chart::error('amount', 'amount_required'));
        if ($amount->isZero()) {
            throw Chart::error('amount', 'amount_positive');
        }
        $draft = new Draft(T::WriteOff);
        [$direction, $key] = $amount->isPositive() ? [Direction::Expense, Category::BAD_DEBT] : [Direction::Income, Category::DEBT_FORGIVEN];
        $draft->categoryId = $chart->category($key);

        return $draft->move($account, $amount->negated())
            ->count(Scope::Personal, $direction, $this->inEgp($amount->abs(), $account, $data, $chart, $draft), $draft->categoryId, $account->person_id);
    }

    private function profit(OperationData $data, Chart $chart): Draft
    {
        $draft = new Draft(T::Profit);
        $draft->categoryId = $chart->category(Category::PROJECT_PROFIT);
        $amount = self::positive($data->amount);

        return $draft->move($chart->system(Account::PROFIT_DUE), $amount)
            ->count(Scope::Personal, Direction::Income, $amount, $draft->categoryId);
    }

    /** The yearly distribution: `amount` in total, of which `reinvested` stays in the project. */
    private function distribution(OperationData $data, Chart $chart): Draft
    {
        $draft = new Draft(T::Distribution);
        $draft->categoryId = $chart->category(Category::PROJECT_PROFIT);
        $total = self::positive($data->amount);
        $reinvested = Decimal::money($data->reinvested ?? 0);
        $cash = $total->minus($reinvested);
        if ($reinvested->isNegative() || $cash->isNegative()) {
            throw Chart::error('reinvested', 'reinvested_too_much');
        }
        if ($cash->isPositive()) {
            $draft->move(self::egpWallet($chart->account($data->account_id)), $cash);
        }
        if ($reinvested->isPositive()) {
            $draft->move($chart->system(Account::PROJECT), $reinvested);
        }

        return $draft->count(Scope::Personal, Direction::Income, $total, $draft->categoryId);
    }

    /** Totals are kept in EGP. The rate used is stored, so later prices do not rewrite an old month. */
    private function inEgp(BigDecimal $amount, Account $account, OperationData $data, Chart $chart, Draft $draft): BigDecimal
    {
        if (! $account->isForeign()) {
            return $amount;
        }
        $rate = $chart->rate($data);
        $draft->settled['rate'] = (string) $rate;

        return Decimal::product($amount, $rate);
    }

    public static function positive(?BigDecimal $amount, string $field = 'amount'): BigDecimal
    {
        $amount = $amount === null ? throw Chart::error($field, 'amount_required') : Decimal::money($amount);

        return $amount->isPositive() ? $amount : throw Chart::error($field, 'amount_positive');
    }

    public static function egpWallet(Account $account): Account
    {
        return $account->kind->isPersonalWallet() && ! $account->isForeign() ? $account : throw Chart::error('account_id', 'egp_wallet_only');
    }
}
