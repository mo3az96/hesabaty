<?php

declare(strict_types=1);

namespace App\Domain\Month;

use App\Domain\Household\Household;
use App\Domain\Household\Week;
use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Months;
use App\Domain\Prices\Prices;
use App\Domain\Wealth\JamiyaStatus;
use App\Domain\Zakat\Hijri;
use App\Enums\PriceKind;
use App\Models\Account;
use App\Models\FixedItem;
use App\Models\GoldPiece;
use App\Models\Jamiya;
use App\Models\Month;
use App\Models\Operation;
use App\Models\Setting;
use App\Models\ZakatRecord;
use App\Support\Backups;
use Illuminate\Database\Eloquent\Collection;

/** What the home screen asks for. It never acts by itself. */
final class Reminders
{
    public function __construct(private readonly Months $months, private readonly Household $household, private readonly Backups $backups, private readonly Balances $balances) {}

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
        if ($plan !== null && $plan['missing']->isPositive()) {
            $list[] = ['kind' => 'shortfall', 'amount' => (string) $plan['missing']];
        }
        $today = today()->format('Y-m-d');
        foreach (Jamiya::query()->with('account')->whereRelation('account', 'archived_at', null)->orderBy('id')->get() as $jamiya) {
            $status = new JamiyaStatus($jamiya, $today);
            $about = ['name' => $jamiya->account->name, 'account_id' => (string) $jamiya->account_id];
            if ($status->remaining->isPositive()) {
                $list[] = ['kind' => 'jamiya', 'amount' => (string) $status->remaining, ...$about];
            }
            if ($status->payoutIsDue()) {
                $list[] = ['kind' => 'payout', 'amount' => (string) $jamiya->totalPayout(), ...$about];
            }
        }
        $balances = $this->balances->all();
        $isHeld = fn (Account $a): bool => isset($balances[$a->id]) && ! $balances[$a->id]->isZero();
        foreach (Account::query()->where('is_loan', true)->whereNull('archived_at')->where('due_date', '<=', $today)->get()->filter($isHeld) as $loan) {
            $list[] = ['kind' => 'loan', 'name' => $loan->name, 'account_id' => (string) $loan->id];
        }
        // Prices matter only for what I hold.
        $dollars = array_filter(Account::query()->where('currency', 'USD')->get()->all(), $isHeld);
        $held = [
            PriceKind::UsdEgp->value => $dollars !== [],
            PriceKind::Gold24->value => GoldPiece::query()->whereRaw('weight > (SELECT COALESCE(SUM(weight), 0) FROM gold_sales WHERE gold_piece_id = gold_pieces.id)')->exists(),
        ];
        foreach (PriceKind::cases() as $kind) {
            $about = ['name' => __("ledger.prices.{$kind->value}")];
            if (Prices::pending($kind) !== null) {
                $list[] = ['kind' => 'price_jump', ...$about];
            } elseif ($held[$kind->value] && Prices::isStale($kind)) {
                $list[] = ['kind' => 'price_stale', ...$about];
            }
        }
        if ($held[PriceKind::Gold24->value] && Prices::gapIsOld()) {
            $list[] = ['kind' => 'gold_gap'];
        }
        // From a week before Ramadan until it ends, unless this year's zakat is already recorded.
        $ramadan = Hijri::ramadan($today);
        if ($ramadan['days'] <= 7 && ZakatRecord::query()->where('hijri_year', $ramadan['year'])->doesntExist()) {
            $list[] = ['kind' => 'zakat'];
        }
        $backup = $this->backups->all()[0] ?? null;
        if ($backup === null) {
            $list[] = ['kind' => 'backup_none'];
        } elseif (now()->subDays(2)->isAfter($backup['at'])) {
            $list[] = ['kind' => 'backup'];
        }
        if ($backup !== null && $this->backups->downloadIsDue()) {
            $list[] = ['kind' => 'backup_download'];
        }

        return $list;
    }

    /**
     * This month's fixed items that are still unpaid. What the project's profit pays goes by the calendar month, as the profit does:
     * the 1st may still belong to the month of the last payday.
     *
     * @return Collection<int, FixedItem>
     */
    public function unpaid(Month $month): Collection
    {
        $last = $this->months->lastDay($month);
        $paid = Operation::query()->whereNotNull('fixed_item_id')->where('date', '>=', $month->start_date->format('Y-m-d'))
            ->when($last, fn ($query) => $query->where('date', '<=', $last))->pluck('fixed_item_id');

        $today = today()->format('Y-m-d');

        return FixedItem::query()->whereNull('archived_at')->orderBy('id')->get()
            ->reject(fn (FixedItem $i): bool => $i->fed_by_profit ? $i->hasEndedBy($today) || $i->isPaidInMonthOf($today) : $paid->contains($i->id))->values();
    }
}
