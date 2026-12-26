<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Enums\OperationType;
use App\Models\Jamiya;
use App\Models\Movement;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;

/** Where a jam'iya stands on a day: instalments due by then, paid, and whether my turn has been paid out. */
final readonly class JamiyaStatus
{
    public BigDecimal $paid;

    public BigDecimal $received;

    /** Instalments that have fallen due, this month's included. */
    public int $due;

    /** What I still have to pay for the months up to this one. */
    public BigDecimal $remaining;

    public CarbonImmutable $payoutMonth;

    public CarbonImmutable $lastMonth;

    /** @param bool $paidSince count what was paid after that day as well */
    public function __construct(public Jamiya $jamiya, public string $on, bool $paidSince = false)
    {
        $moves = Movement::query()->toBase()->join('operations', 'operations.id', '=', 'movements.operation_id')
            ->where('movements.account_id', $jamiya->account_id)->when(! $paidSince, fn ($query) => $query->where('movements.date', '<=', $on))->where('operations.type', '!=', OperationType::Opening->value)
            ->selectRaw('COALESCE(SUM(GREATEST(movements.amount, 0)), 0) AS paid, COALESCE(SUM(LEAST(movements.amount, 0)), 0) AS received')->first();

        $start = CarbonImmutable::parse($jamiya->start_month)->startOfMonth();
        $today = CarbonImmutable::parse($on);
        $passed = ($today->year - $start->year) * 12 + $today->month - $start->month + 1;

        $this->paid = Decimal::money($jamiya->instalment->multipliedBy($jamiya->paid_before)->plus((string) $moves->paid));
        $this->received = $jamiya->received_before ? $jamiya->totalPayout() : Decimal::money((string) $moves->received)->abs();
        $this->due = max(0, min($jamiya->months, $passed));
        $remaining = $jamiya->instalment->multipliedBy($this->due)->minus($this->paid);
        $this->remaining = Decimal::money($remaining->isPositive() ? $remaining : 0);
        $this->payoutMonth = $start->addMonths($jamiya->my_turn - 1);
        $this->lastMonth = $start->addMonths($jamiya->months - 1);
    }

    public function payoutIsDue(): bool
    {
        return $this->received->isZero() && $this->payoutMonth->format('Y-m-d') <= $this->on;
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        $jamiya = $this->jamiya;

        return [
            'id' => $jamiya->id, 'account_id' => $jamiya->account_id, 'name' => $jamiya->account->name,
            'instalment' => (string) $jamiya->instalment, 'months' => $jamiya->months, 'start_month' => $jamiya->start_month->format('Y-m-d'),
            'my_turn' => $jamiya->my_turn, 'payout' => $jamiya->payout?->__toString(), 'fed_by_profit' => $jamiya->fed_by_profit,
            'paid_before' => $jamiya->paid_before, 'received_before' => $jamiya->received_before,
            'total_payout' => (string) $jamiya->totalPayout(), 'paid' => (string) $this->paid, 'received' => (string) $this->received,
            'remaining' => (string) $this->remaining, 'payout_month' => $this->payoutMonth->format('Y-m-d'), 'last_month' => $this->lastMonth->format('Y-m-d'),
            'months_left' => $jamiya->months - $this->due, 'payout_due' => $this->payoutIsDue(),
        ];
    }
}
