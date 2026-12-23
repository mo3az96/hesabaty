<?php

declare(strict_types=1);

use App\Models\Month;
use App\Models\User;
use Illuminate\Support\Facades\File;

it('serves the built app from the same origin and keeps unknown API paths as JSON', function (): void {
    $spa = storage_path('framework/testing/spa');
    File::ensureDirectoryExists($spa);
    File::put("$spa/index.html", '<!doctype html><title>spa</title>');
    File::put("$spa/sw.js", '// worker');
    config(['app.spa_path' => $spa]);

    foreach (['/', '/house', '/apiary'] as $path) {
        $this->get($path)->assertOk()->assertHeader('Content-Type', 'text/html; charset=UTF-8')->assertHeader('Cache-Control', 'no-cache, public');
    }
    $this->get('/sw.js')->assertOk();
    $this->get('/api/v1/nothing')->assertNotFound()->assertJsonStructure(['message']);
    $this->get('/app/assets/gone.js')->assertNotFound();
});

it('opens the home screen with balances, the month and net worth', function (): void {
    $this->travelTo('2027-01-15 10:00');
    book();
    Month::create(['start_date' => '2027-01-01', 'label' => 'يناير 2027']);
    record('expense', ['on' => 'pocket', 'amount' => '12.5']);

    $this->actingAs(User::factory()->create())->getJson('/api/v1/summary')->assertOk()
        ->assertJsonPath('data.accounts.0', ['id' => account('pocket')->id, 'kind' => 'wallet', 'key' => 'pocket', 'name' => 'المحفظة', 'currency' => 'EGP', 'person_id' => null, 'archived' => false, 'balance' => '987.50'])
        ->assertJsonPath('data.month.expense', '12.50')->assertJsonPath('data.month.left', '-12.50')
        ->assertJsonPath('data.net_worth.total', worth())->assertJsonPath('data.net_worth.missing_prices', []);
});

it('starts empty after installing', function (): void {
    $this->actingAs(User::factory()->create())->getJson('/api/v1/summary')->assertOk()
        ->assertJsonPath('data.month', null)->assertJsonPath('data.net_worth.total', '0.00')->assertJsonCount(10, 'data.accounts');
});

it('runs the scheduled work inside one process', function (): void {
    $this->artisan('schedule:run')->assertSuccessful();
    expect(cache('scheduler.heartbeat'))->not->toBeNull();
});

it('lets the browser say which page a request came from, or nobody stays signed in', function (): void {
    preg_match('/Referrer-Policy "([^"]+)"/', (string) file_get_contents(public_path('.htaccess')), $policy);
    expect($policy[1])->toBe('same-origin');
});
