<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uuid
 * @property int $hijri_year
 * @property Carbon|null $date
 * @property bool $by_hand
 * @property BigDecimal $due
 * @property BigDecimal $paid_before
 * @property array<string, mixed>|null $snapshot
 */
class ZakatRecord extends Model
{
    protected $fillable = ['uuid', 'hijri_year', 'date', 'by_hand', 'due', 'paid_before', 'snapshot'];

    protected $attributes = ['by_hand' => false, 'paid_before' => '0.00'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'by_hand' => 'boolean', 'due' => MoneyCast::class, 'paid_before' => MoneyCast::class, 'snapshot' => 'array'];
    }

    /** @return HasMany<Operation, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Operation::class);
    }

    /** In EGP, whatever wallet it came from. */
    public function paid(): BigDecimal
    {
        $sum = Effect::query()->toBase()->whereIn('operation_id', $this->payments()->select('id')->toBase())->sum('amount');

        return $this->paid_before->plus(Decimal::money((string) $sum));
    }
}
