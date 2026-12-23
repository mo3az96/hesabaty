<?php

declare(strict_types=1);

namespace App\Enums;

enum OperationType: string
{
    case Expense = 'expense';
    case Income = 'income';
    case HouseExpense = 'house_expense';
    case HouseContribution = 'house_contribution';
    case Adjustment = 'adjustment';
    case Opening = 'opening';
    case WriteOff = 'write_off';
    case Profit = 'profit';
    case Distribution = 'distribution';
    case ZakatPayment = 'zakat_payment';
    case GoldBuy = 'gold_buy';
    case GoldSell = 'gold_sell';

    // Money that changes place. The user only picks two sides; TransferRules names the operation.
    case Transfer = 'transfer';
    case Exchange = 'exchange';
    case PersonOut = 'person_out';
    case PersonIn = 'person_in';
    case MyContribution = 'my_contribution';
    case FundLoan = 'fund_loan';
    case HouseMove = 'house_move';
    case JamiyaInstalment = 'jamiya_instalment';
    case JamiyaPayout = 'jamiya_payout';
    case ProfitToJamiya = 'profit_to_jamiya';
    case ProfitReceived = 'profit_received';
    case ProjectDeposit = 'project_deposit';
    case ProjectWithdrawal = 'project_withdrawal';

    public function isTransfer(): bool
    {
        return match ($this) {
            self::Expense, self::Income, self::HouseExpense, self::HouseContribution, self::Adjustment, self::Opening, self::WriteOff,
            self::Profit, self::Distribution, self::ZakatPayment, self::GoldBuy, self::GoldSell => false,
            default => true,
        };
    }
}
