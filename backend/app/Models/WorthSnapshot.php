<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $date
 * @property BigDecimal $total
 * @property array<string, string> $lines
 * @property bool $complete
 */
class WorthSnapshot extends Model
{
    protected $fillable = ['date', 'total', 'lines', 'complete'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'total' => MoneyCast::class, 'lines' => 'array', 'complete' => 'boolean'];
    }
}
