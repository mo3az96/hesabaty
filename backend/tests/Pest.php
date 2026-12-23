<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->beforeEach(function (): void {
    Storage::fake('backups');
    // No test talks to a real website.
    Http::preventStrayRequests();
})->in('Feature');

require_once __DIR__.'/Book.php';
