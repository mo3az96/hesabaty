<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $start_date
 * @property string $mode full, prorated or custom
 * @property BigDecimal|null $budget only for custom
 */
class HouseWeek extends Model
{
    protected $fillable = ['start_date', 'mode', 'budget'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['start_date' => 'date:Y-m-d', 'budget' => MoneyCast::class];
    }
}
