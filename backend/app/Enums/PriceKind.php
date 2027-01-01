<?php

declare(strict_types=1);

namespace App\Enums;

enum PriceKind: string
{
    /** One dollar, EGP. */
    case Dollar = 'dollar';
    /** One gram of 24k, EGP. */
    case Gold = 'gold';
}
