<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use App\Casts\WeightCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $gold_piece_id
 * @property BigDecimal $weight
 * @property BigDecimal $cost
 * @property BigDecimal $proceeds
 */
class GoldSale extends Model
{
    public $timestamps = false;

    protected $fillable = ['gold_piece_id', 'date', 'weight', 'cost', 'proceeds'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'weight' => WeightCast::class, 'cost' => MoneyCast::class, 'proceeds' => MoneyCast::class];
    }
}
