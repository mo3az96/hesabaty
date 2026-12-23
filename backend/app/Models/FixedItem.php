<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property BigDecimal $amount
 * @property int|null $category_id
 * @property int|null $person_id
 * @property int|null $account_id
 * @property Carbon|null $archived_at
 */
class FixedItem extends Model
{
    protected $fillable = ['name', 'amount', 'category_id', 'person_id', 'account_id', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['amount' => MoneyCast::class, 'archived_at' => 'datetime'];
    }
}
