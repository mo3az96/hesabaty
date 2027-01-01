<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\RateCast;
use App\Enums\PriceKind;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * The price now. There is no history.
 *
 * @property PriceKind $kind
 * @property BigDecimal $value
 * @property string $source
 * @property bool $fixed typed by me; stays until I go back to automatic
 * @property Carbon $priced_at
 */
class Price extends Model
{
    protected $primaryKey = 'kind';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = ['kind', 'value', 'source', 'fixed', 'priced_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['kind' => PriceKind::class, 'value' => RateCast::class, 'fixed' => 'boolean', 'priced_at' => 'datetime'];
    }

    public static function of(PriceKind $kind): ?self
    {
        return self::query()->where('kind', $kind)->first();
    }
}
