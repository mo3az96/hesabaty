<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;

it('serves the built app from the same origin and keeps unknown API paths as JSON', function (): void {
    $spa = storage_path('framework/testing/spa');
    File::ensureDirectoryExists($spa);
    File::put("$spa/index.html", '<!doctype html><title>spa</title>');
    File::put("$spa/sw.js", '// worker');
    config(['app.spa_path' => $spa]);

    foreach (['/', '/holdings', '/apiary'] as $path) {
        $this->get($path)->assertOk()->assertHeader('Content-Type', 'text/html; charset=UTF-8')->assertHeader('Cache-Control', 'no-cache, public');
    }
    $this->get('/sw.js')->assertOk();
    $this->get('/api/v1/nothing')->assertNotFound()->assertJsonStructure(['message']);
    $this->get('/app/assets/gone.js')->assertNotFound();
});

it('runs the scheduled work inside one process', function (): void {
    // In the middle of the day, so that neither a price nor a backup is due.
    $this->travelTo('2027-01-15 12:30');
    $this->artisan('schedule:run')->assertSuccessful();
    expect(cache('scheduler.heartbeat'))->not->toBeNull();
});

it('lets the browser say which page a request came from, or nobody stays signed in', function (): void {
    preg_match('/Referrer-Policy "([^"]+)"/', (string) file_get_contents(public_path('.htaccess')), $policy);
    expect($policy[1])->toBe('same-origin');
});
