<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property BigDecimal $cost
 */
class GoldLot extends Model
{
    public $timestamps = false;

    protected $fillable = ['date', 'cost', 'storage_place'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'cost' => MoneyCast::class];
    }

    /** @return HasMany<GoldPiece, $this> */
    public function pieces(): HasMany
    {
        return $this->hasMany(GoldPiece::class);
    }
}
