<?php

declare(strict_types=1);

use App\Domain\Prices\Prices;
use App\Domain\Reports\WorthHistory;
use App\Domain\Wealth\ProjectProfit;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

// Shared hosting: one cron line runs schedule:run every minute. Everything runs inside that process.
Schedule::call(fn () => Cache::forever('scheduler.heartbeat', now()->toIso8601String()))->name('heartbeat')->everyMinute();

// Due on the 1st; every hour, so that a server that was down makes it up.
Schedule::call(fn () => app(ProjectProfit::class)->run())->name('project-profit')->hourly();

// After the profit of the 1st, which is part of it.
Schedule::call(fn () => app(WorthHistory::class)->store())->name('net-worth')->hourlyAt(5);

// Twice a day; hourly runs only repeat a failed one.
Schedule::call(fn () => app(Prices::class)->updateIfDue())->name('prices')->hourlyAt(10);

Schedule::call(fn () => Artisan::call('backup:clean'))->name('backup-clean')->dailyAt('01:30');
Schedule::call(fn () => Artisan::call('backup:run', ['--only-db' => true]))->name('backup')->dailyAt('02:00');
