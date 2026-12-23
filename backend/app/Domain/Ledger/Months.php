<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Models\Month;
use Carbon\CarbonImmutable;

/** The month runs from one payday to the next, for me and for the household. */
final class Months
{
    /** The month a date belongs to: the latest one that had started by then. */
    public function on(string $date): ?Month
    {
        return Month::query()->where('start_date', '<=', $date)->orderByDesc('start_date')->first();
    }

    /** The last day, or null while no later month exists: until payday, everything belongs to this one. */
    public function lastDay(Month $month): ?string
    {
        $next = Month::query()->where('start_date', '>', $month->start_date->format('Y-m-d'))->orderBy('start_date')->first();

        return $next?->start_date->subDay()->format('Y-m-d');
    }

    /** For planning before the next payday is known: it is taken to fall on the same day of the next calendar month. */
    public function expectedLastDay(Month $month): string
    {
        return $this->lastDay($month)
            ?? CarbonImmutable::parse($month->start_date)->addMonthNoOverflow()->subDay()->format('Y-m-d');
    }
}
