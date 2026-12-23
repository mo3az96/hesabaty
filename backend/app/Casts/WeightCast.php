<?php

declare(strict_types=1);

namespace App\Casts;

use App\Support\Decimal;

final class WeightCast extends DecimalCast
{
    protected function scale(): int
    {
        return Decimal::WEIGHT;
    }
}
