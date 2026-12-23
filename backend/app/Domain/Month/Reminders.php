<?php

declare(strict_types=1);

namespace App\Domain\Month;

use App\Domain\Household\Household;
use App\Domain\Household\Week;
use App\Domain\Ledger\Months;
use App\Domain\Wealth\JamiyaStatus;
use App\Models\FixedItem;
use App\Models\Jamiya;
use App\Models\Month;
use App\Models\Operation;
use App\Models\Setting;
use App\Support\Backups;
use Illuminate\Database\Eloquent\Collection;

/** What the home screen asks for. It never acts by itself. */
final class Reminders
{
    public function __construct(private readonly Months $months, private readonly Household $household, private readonly Backups $backups) {}

    /**
     * @param  list<Week>  $weeks
     * @return list<array<string, string>>
     */
    public function now(?Month $month, array $weeks): array
    {
        $list = [];
        if (! Setting::read('setup_done', false)) {
            $list[] = ['kind' => 'setup'];
        }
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
        $today = today()->format('Y-m-d');
        foreach (Jamiya::query()->with('account')->whereRelation('account', 'archived_at', null)->get() as $jamiya) {
            $status = new JamiyaStatus($jamiya, $today);
            $about = ['name' => $jamiya->account->name, 'account_id' => (string) $jamiya->account_id];
            if ($status->remaining->isPositive()) {
                $list[] = ['kind' => 'jamiya', 'amount' => (string) $status->remaining, ...$about];
            }
            if ($status->payoutIsDue()) {
                $list[] = ['kind' => 'payout', 'amount' => (string) $jamiya->totalPayout(), ...$about];
            }
        }
        $backup = $this->backups->all()[0] ?? null;
        if ($backup !== null && now()->subDays(2)->isAfter($backup['at'])) {
            $list[] = ['kind' => 'backup'];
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
