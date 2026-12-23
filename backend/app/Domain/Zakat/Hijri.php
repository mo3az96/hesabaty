<?php

declare(strict_types=1);

namespace App\Domain\Zakat;

use Carbon\CarbonImmutable;
use IntlDateFormatter;

/** The Umm al-Qura calendar. The sighting in Egypt can differ from it by a day. */
final class Hijri
{
    private const RAMADAN = 9;

    /** @return array{year: int, month: int, day: int} */
    public static function of(string $date): array
    {
        [$year, $month, $day] = array_map('intval', explode('-', self::format($date, 'en_US', 'y-M-d')));

        return ['year' => $year, 'month' => $month, 'day' => $day];
    }

    public static function label(string $date): string
    {
        return self::format($date, 'ar_EG', 'd MMMM y');
    }

    /**
     * The Ramadan going on, or the next one.
     *
     * @return array{year: int, date: string, days: int} days are zero while it lasts
     */
    public static function ramadan(string $today): array
    {
        $now = self::of($today);
        $day = CarbonImmutable::parse($today);
        if ($now['month'] === self::RAMADAN) {
            return ['year' => $now['year'], 'date' => $day->subDays($now['day'] - 1)->format('Y-m-d'), 'days' => 0];
        }
        for ($days = 1; ; $days++) {
            $then = self::of($day->addDays($days)->format('Y-m-d'));
            if ($then['month'] === self::RAMADAN) {
                return ['year' => $then['year'], 'date' => $day->addDays($days)->format('Y-m-d'), 'days' => $days];
            }
        }
    }

    private static function format(string $date, string $locale, string $pattern): string
    {
        $formatter = new IntlDateFormatter("$locale@calendar=islamic-umalqura;numbers=latn", IntlDateFormatter::NONE, IntlDateFormatter::NONE, 'UTC', IntlDateFormatter::TRADITIONAL, $pattern);

        return (string) $formatter->format(CarbonImmutable::parse("$date 12:00", 'UTC'));
    }
}
