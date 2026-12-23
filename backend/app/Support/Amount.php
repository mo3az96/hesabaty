<?php

declare(strict_types=1);

namespace App\Support;

use Brick\Math\BigDecimal;

/** An amount as it is written inside an Arabic sentence. */
final class Amount
{
    public static function text(BigDecimal $amount, string $currency = 'EGP'): string
    {
        [$whole, $fraction] = explode('.', (string) Decimal::money($amount->abs()));
        $digits = preg_replace('/\B(?=(\d{3})+$)/', ',', $whole).($fraction === '00' ? '' : ".$fraction");
        // Isolated left to right, so that the minus sign stays in front of the digits.
        $text = "\u{2066}".($amount->isNegative() ? '-' : '').$digits."\u{2069}";

        return $currency === 'USD' ? "$text دولار" : "$text جنيه";
    }
}
