<?php

declare(strict_types=1);

namespace App\Support;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use InvalidArgumentException;

/** The only place where amounts are rounded: half up, once, when stored. */
final class Decimal
{
    public const MONEY = 2;

    public const QUANTITY = 3;

    public const RATE = 6;

    public static function round(mixed $value, int $scale): BigDecimal
    {
        if (! is_string($value) && ! is_int($value) && ! $value instanceof BigDecimal) {
            throw new InvalidArgumentException('Decimal values must be strings, integers or BigDecimal, never '.get_debug_type($value).'.');
        }

        return BigDecimal::of($value)->toScale($scale, RoundingMode::HalfUp);
    }

    public static function money(mixed $value): BigDecimal
    {
        return self::round($value, self::MONEY);
    }

    public static function product(BigDecimal $a, BigDecimal $b): BigDecimal
    {
        return self::money($a->multipliedBy($b));
    }

    public static function quotient(BigDecimal $a, BigDecimal $b, int $scale = self::MONEY): BigDecimal
    {
        return $a->dividedBy($b, $scale, RoundingMode::HalfUp);
    }
}
