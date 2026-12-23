<?php

declare(strict_types=1);

namespace App\Enums;

enum Scope: string
{
    case Personal = 'personal';
    case Household = 'household';
}
