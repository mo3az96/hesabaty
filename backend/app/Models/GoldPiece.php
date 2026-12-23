<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use App\Casts\WeightCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string|null $description
 * @property GoldLot $lot
 * @property int $karat
 * @property BigDecimal $weight
 * @property BigDecimal $cost
 */
class GoldPiece extends Model
{
    public $timestamps = false;

    protected $fillable = ['description', 'karat', 'weight', 'cost'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['karat' => 'integer', 'weight' => WeightCast::class, 'cost' => MoneyCast::class];
    }

    /** @return BelongsTo<GoldLot, $this> */
    public function lot(): BelongsTo
    {
        return $this->belongsTo(GoldLot::class, 'gold_lot_id');
    }

    /** @return HasMany<GoldSale, $this> */
    public function sales(): HasMany
    {
        return $this->hasMany(GoldSale::class);
    }
}
