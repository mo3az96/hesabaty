<?php

declare(strict_types=1);

use App\Domain\Prices\Prices;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

// Shared hosting: one cron line runs schedule:run every minute. Everything runs inside that process.
Schedule::call(fn () => Cache::forever('scheduler.heartbeat', now()->toIso8601String()))->name('heartbeat')->everyMinute();

// Once a day; the other hourly runs only repeat a failed one.
Schedule::call(fn () => app(Prices::class)->updateIfDue())->name('prices')->hourlyAt(10);

Schedule::call(fn () => Artisan::call('backup:clean'))->name('backup-clean')->dailyAt('01:30');
Schedule::call(fn () => Artisan::call('backup:run', ['--only-db' => true]))->name('backup')->dailyAt('02:00');
