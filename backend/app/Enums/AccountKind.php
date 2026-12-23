<?php

declare(strict_types=1);

namespace App\Enums;

enum AccountKind: string
{
    case Wallet = 'wallet';
    case Savings = 'savings';
    case House = 'house';
    case Person = 'person';
    case Jamiya = 'jamiya';
    case Project = 'project';
    case ProfitDue = 'profit_due';
    /** What the household fund owes me (positive) or I owe it (negative). */
    case FundLoan = 'fund_loan';

    /** Money I can spend: cash, bank and dollars. */
    public function isPersonalWallet(): bool
    {
        return $this === self::Wallet || $this === self::Savings;
    }

    /** Holds actual cash, mine or the household's, so its balance can be counted and corrected. */
    public function isCash(): bool
    {
        return $this->isPersonalWallet() || $this === self::House;
    }

    /** The household fund is not my money. */
    public function isMine(): bool
    {
        return $this !== self::House;
    }
}
