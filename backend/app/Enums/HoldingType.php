<?php

declare(strict_types=1);

namespace App\Enums;

enum HoldingType: string
{
    case Amount = 'amount';
    case Dollar = 'dollar';
    case Gold = 'gold';

    /** What it is multiplied by. An amount is already in pounds. */
    public function price(): ?PriceKind
    {
        return match ($this) {
            self::Amount => null,
            self::Dollar => PriceKind::Dollar,
            self::Gold => PriceKind::Gold,
        };
    }

    public function places(): int
    {
        return $this === self::Gold ? 3 : 2;
    }
}
