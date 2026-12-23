<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $account_id
 * @property BigDecimal $instalment
 * @property int $months
 * @property Carbon $start_month
 * @property int $my_turn
 * @property BigDecimal|null $payout
 * @property bool $fed_by_profit
 * @property int $paid_before
 * @property bool $received_before
 * @property Account $account
 */
class Jamiya extends Model
{
    protected $fillable = ['account_id', 'instalment', 'months', 'start_month', 'my_turn', 'payout', 'fed_by_profit', 'paid_before', 'received_before'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'instalment' => MoneyCast::class, 'payout' => MoneyCast::class, 'start_month' => 'date:Y-m-d', 'months' => 'integer', 'my_turn' => 'integer',
            'paid_before' => 'integer', 'fed_by_profit' => 'boolean', 'received_before' => 'boolean',
        ];
    }

    /** @return BelongsTo<Account, $this> */
    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function totalPayout(): BigDecimal
    {
        return $this->payout ?? $this->instalment->multipliedBy($this->months);
    }

    /** Saved so far, less a payout already taken: below zero it is still owed. */
    public function opening(): BigDecimal
    {
        $paid = $this->instalment->multipliedBy($this->paid_before);

        return $this->received_before ? $paid->minus($this->totalPayout()) : $paid;
    }
}
