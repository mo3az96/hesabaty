<?php

declare(strict_types=1);

namespace App\Enums;

enum Ledger: string
{
    case Me = 'me';
    case House = 'house';
}
