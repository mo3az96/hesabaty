<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property BigDecimal $amount
 * @property int|null $category_id
 * @property int|null $person_id
 * @property int|null $account_id
 * @property bool $fed_by_profit
 * @property Carbon|null $last_month
 * @property Carbon|null $archived_at
 */
class FixedItem extends Model
{
    protected $fillable = ['name', 'amount', 'category_id', 'person_id', 'account_id', 'fed_by_profit', 'last_month', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['amount' => MoneyCast::class, 'fed_by_profit' => 'boolean', 'last_month' => 'date:Y-m-d', 'archived_at' => 'datetime'];
    }

    public function hasEndedBy(string $day): bool
    {
        return $this->last_month !== null && $this->last_month->copy()->endOfMonth()->format('Y-m-d') < $day;
    }

    /** In the calendar month of that day, whoever recorded it and wherever it was paid from. */
    public function isPaidInMonthOf(string $day): bool
    {
        $month = CarbonImmutable::parse($day);

        return Operation::query()->where('fixed_item_id', $this->id)
            ->whereBetween('date', [$month->startOfMonth()->format('Y-m-d'), $month->endOfMonth()->format('Y-m-d')])->exists();
    }
}
