<?php

declare(strict_types=1);

namespace App\Enums;

enum PriceKind: string
{
    case UsdEgp = 'usd_egp';
    /** One gram of 24k in the local market, EGP. */
    case Gold24 = 'gold_24k';
}
