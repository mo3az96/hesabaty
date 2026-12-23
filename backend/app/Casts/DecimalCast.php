<?php

declare(strict_types=1);

namespace App\Casts;

use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;

/** @implements CastsAttributes<BigDecimal, BigDecimal|string|int> */
abstract class DecimalCast implements CastsAttributes
{
    abstract protected function scale(): int;

    /** @param array<string, mixed> $attributes */
    public function get(Model $model, string $key, mixed $value, array $attributes): ?BigDecimal
    {
        return $value === null ? null : Decimal::round($value, $this->scale());
    }

    /** @param array<string, mixed> $attributes */
    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        return $value === null ? null : (string) Decimal::round($value, $this->scale());
    }
}
