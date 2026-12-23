<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\RateCast;
use App\Enums\PriceKind;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property PriceKind $kind
 * @property BigDecimal $value
 * @property string $source
 * @property Carbon $effective_at
 */
class Price extends Model
{
    protected $fillable = ['kind', 'value', 'source', 'effective_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['kind' => PriceKind::class, 'value' => RateCast::class, 'effective_at' => 'datetime'];
    }

    public static function latestOf(PriceKind $kind, ?string $on = null): ?BigDecimal
    {
        return self::query()->where('kind', $kind)
            ->when($on, fn ($query) => $query->where('effective_at', '<=', "$on 23:59:59"))
            ->orderByDesc('effective_at')->orderByDesc('id')->first()?->value;
    }
}
