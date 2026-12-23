<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $account_id
 * @property BigDecimal $amount
 */
class Movement extends Model
{
    public $timestamps = false;

    protected $fillable = ['account_id', 'date', 'amount'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'amount' => MoneyCast::class];
    }
}
