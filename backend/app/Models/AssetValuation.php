<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $date
 * @property BigDecimal $total_value
 * @property BigDecimal $share_value
 */
class AssetValuation extends Model
{
    public $timestamps = false;

    protected $fillable = ['date', 'total_value', 'share_value'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'total_value' => MoneyCast::class, 'share_value' => MoneyCast::class];
    }
}
