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

    /** Starts a month on this date, unless one already does. */
    public function start(string $date): Month
    {
        return Month::query()->firstOrCreate(['start_date' => $date], ['label' => self::label($date)]);
    }

    /** A payday in the second half of a month is for the month after it. */
    public static function calendarMonth(string $start): CarbonImmutable
    {
        $date = CarbonImmutable::parse($start);

        return $date->day > 15 ? $date->startOfMonth()->addMonth() : $date->startOfMonth();
    }

    public static function label(string $start): string
    {
        return self::calendarMonth($start)->locale('ar')->translatedFormat('F Y');
    }

    /** The calendar month has turned and no payday has been confirmed for it. */
    public function paydayIsDue(): bool
    {
        $month = $this->on(today()->format('Y-m-d'));

        return $month === null || self::calendarMonth($month->start_date->format('Y-m-d'))->isBefore(today()->startOfMonth());
    }

    /** The last day, or null while no later month exists: until payday, everything belongs to this one. */
    public function lastDay(Month $month): ?string
    {
        $next = Month::query()->where('start_date', '>', $month->start_date->format('Y-m-d'))->orderBy('start_date')->first();

        return $next?->start_date->subDay()->format('Y-m-d');
    }

    /** @return array{id: int, label: string, start_date: string, previous: int|null, next: int|null} the month and the ones to step to */
    public function describe(Month $month): array
    {
        $start = $month->start_date->format('Y-m-d');

        return [
            'id' => $month->id, 'label' => $month->label, 'start_date' => $start,
            'previous' => Month::query()->where('start_date', '<', $start)->orderByDesc('start_date')->value('id'),
            'next' => Month::query()->where('start_date', '>', $start)->where('start_date', '<=', today()->format('Y-m-d'))->orderBy('start_date')->value('id'),
        ];
    }

    /** For planning before the next payday is known: it is taken to fall on the same day of the next calendar month. */
    public function expectedLastDay(Month $month): string
    {
        return $this->lastDay($month)
            ?? CarbonImmutable::parse($month->start_date)->addMonthNoOverflow()->subDay()->format('Y-m-d');
    }
}
