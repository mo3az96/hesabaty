<?php

declare(strict_types=1);

namespace App\Domain\Month;

use App\Domain\Household\Household;
use App\Domain\Household\Week;
use App\Domain\Ledger\Months;
use App\Models\FixedItem;
use App\Models\Month;
use App\Models\Operation;
use Illuminate\Database\Eloquent\Collection;

/** What the home screen asks for. It never acts by itself. */
final class Reminders
{
    public function __construct(private readonly Months $months, private readonly Household $household) {}

    /**
     * @param  list<Week>  $weeks
     * @return list<array<string, string>>
     */
    public function now(?Month $month, array $weeks): array
    {
        $list = [];
        if ($this->months->paydayIsDue()) {
            $list[] = ['kind' => 'payday'];
        }
        foreach ($weeks as $week) {
            if ($week->current && ! $week->started && $week->budget !== null) {
                $list[] = ['kind' => 'week'];
            }
        }
        $plan = $month && $weeks[0]->current ? $this->household->plan($month, $weeks) : null;
        if ($plan !== null && $plan['difference']->isNegative()) {
            $list[] = ['kind' => 'shortfall', 'amount' => (string) $plan['difference']->abs()];
        }

        return $list;
    }

    /** @return Collection<int, FixedItem> this month's fixed items that are still unpaid */
    public function unpaid(Month $month): Collection
    {
        $last = $this->months->lastDay($month);
        $paid = Operation::query()->whereNotNull('fixed_item_id')->where('date', '>=', $month->start_date->format('Y-m-d'))
            ->when($last, fn ($query) => $query->where('date', '<=', $last))->pluck('fixed_item_id');

        return FixedItem::query()->whereNull('archived_at')->whereNotIn('id', $paid)->orderBy('id')->get();
    }
}
