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
 * @property bool $is_me
 * @property Carbon|null $archived_at
 */
class Contributor extends Model
{
    protected $fillable = ['name', 'amount', 'is_me', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['amount' => MoneyCast::class, 'is_me' => 'boolean', 'archived_at' => 'datetime'];
    }

    /** What I have promised to pay into the fund each month, if I am on the list. */
    public static function me(): ?self
    {
        return self::query()->where('is_me', true)->whereNull('archived_at')->first();
    }
}
