<?php

declare(strict_types=1);

use App\Domain\Prices\Prices;
use App\Enums\PriceKind;
use App\Models\Price;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->travelTo('2027-01-10 09:00');
    $this->actingAs(User::factory()->create());
    /** What the websites answer from now on; null is a failure. */
    $this->web = function (string|float|null $usd, string|float|null $ounce, ?string $usdBackup = null, ?string $gramBackup = null): void {
        Http::swap(new Factory);
        $at = now()->toIso8601String();
        Http::fake([
            'open.er-api.com/*' => $usd === null ? Http::response('', 500) : Http::response(['result' => 'success', 'time_last_update_unix' => now()->timestamp, 'rates' => ['EGP' => (float) $usd]]),
            'cdn.jsdelivr.net/*' => $usdBackup === null ? Http::response('<html>') : Http::response(['date' => now()->format('Y-m-d'), 'usd' => ['egp' => (float) $usdBackup]]),
            'api.gold-api.com/*' => $ounce === null ? Http::response('', 429) : Http::response(['price' => (float) $ounce, 'updatedAt' => $at]),
            'api.goldprice.dev/*' => $gramBackup === null ? Http::response([]) : Http::response(['price_gram_24k' => $gramBackup, 'timestamp' => $at]),
        ]);
    };
    $this->prices = fn () => $this->getJson('/api/v1/prices')->assertOk()->json('data');
    $this->reminders = fn () => collect($this->getJson('/api/v1/summary')->json('data.reminders'))->pluck('kind')->all();
    // An ounce at 3,110.34768 dollars is 100 dollars a gram: 5,000 pounds at 50.
    $this->ounce = '3110.34768';
});

it('works out gold from the world price, the dollar and the local gap', function (): void {
    ($this->web)('50', $this->ounce);
    app(Prices::class)->update();
    $p = ($this->prices)();
    expect($p['usd']['value'])->toBe('50.000000')->and($p['gold']['value'])->toBe('5000.000000')->and($p['gold']['gap'])->toBeNull();

    // The shop asks 4,725 for 21k, which is 5,400 for 24k: 8% over the world.
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '٤٧٢٥', 'karat' => 21])->assertCreated()->assertJsonPath('data.value', '5400.000000');
    expect(($this->prices)()['gold']['gap']['percent'])->toBe('8.0000');

    $this->travel(12)->hours();
    ($this->web)('51.5', $this->ounce);
    app(Prices::class)->updateIfDue();
    $p = ($this->prices)();
    expect($p['usd']['value'])->toBe('51.500000')->and($p['gold']['value'])->toBe('5562.000000')
        ->and(Price::where('kind', 'gold_24k')->count())->toBe(3);

    // Below the world price is possible too; far from it is a typing mistake.
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '5000'])->assertCreated();
    expect(($this->prices)()['gold']['gap']['percent'])->toBe('-2.9126');
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '500'])->assertJsonValidationErrors('value');
});

it('turns to the second source, and keeps the last price when both fail', function (): void {
    ($this->web)(null, null, usdBackup: '50', gramBackup: '100');
    app(Prices::class)->update();
    $p = ($this->prices)();
    expect($p['usd']['source'])->toBe('currency-api')->and($p['gold']['source'])->toBe('goldprice.dev')->and($p['gold']['value'])->toBe('5000.000000');

    ($this->web)(null, null);
    $this->travel(12)->hours();
    app(Prices::class)->updateIfDue();
    // Not marked as done, so the next hourly run tries again.
    ($this->web)('50.5', $this->ounce);
    $this->travel(1)->hours();
    app(Prices::class)->updateIfDue();
    expect(($this->prices)()['usd'])->toMatchArray(['value' => '50.500000', 'stale' => false]);

    ($this->web)(null, null);
    $this->travel(4)->days();
    app(Prices::class)->updateIfDue();
    opening('usd_bank', '100');
    expect(($this->prices)()['usd'])->toMatchArray(['value' => '50.500000', 'stale' => true])->and(($this->reminders)())->toContain('price_stale');
});

it('does not trust a website that stopped updating or answers nonsense', function (): void {
    Http::swap(new Factory);
    Http::fake([
        'open.er-api.com/*' => Http::response(['time_last_update_unix' => now()->subDays(9)->timestamp, 'rates' => ['EGP' => 50]]),
        'cdn.jsdelivr.net/*' => Http::response(['date' => now()->format('Y-m-d'), 'usd' => ['egp' => 'abc']]),
        'api.gold-api.com/*' => Http::response(['price' => 0, 'updatedAt' => now()->toIso8601String()]),
        'api.goldprice.dev/*' => Http::failedConnection(),
    ]);
    app(Prices::class)->update();
    expect(Price::count())->toBe(0)->and(Setting::read('prices_checked_at'))->toBeNull();
});

it('holds back a jump of more than 15% until I agree', function (): void {
    ($this->web)('50', $this->ounce);
    app(Prices::class)->update();
    ($this->web)('60', $this->ounce);
    app(Prices::class)->update();
    $prices = ($this->prices)();
    expect($prices['usd']['value'])->toBe('50.000000')->and($prices['usd']['pending']['value'])->toBe('60.000000')->and($prices['gold']['value'])->toBe('5000.000000')->and(($this->reminders)())->toContain('price_jump');

    // Gold follows the dollar without asking a second time.
    $this->postJson('/api/v1/prices/confirm', ['kind' => 'usd_egp'])->assertOk()->assertJsonPath('data.usd.value', '60.000000')
        ->assertJsonPath('data.gold.value', '6000.000000')->assertJsonPath('data.usd.pending', null);

    // A glitch that goes away by itself leaves nothing behind.
    ($this->web)('6', $this->ounce);
    app(Prices::class)->update();
    ($this->web)('61', $this->ounce);
    app(Prices::class)->update();
    expect(($this->prices)()['usd'])->toMatchArray(['value' => '61.000000', 'pending' => null]);
});

it('keeps a price I fixed until I go back to automatic', function (): void {
    ($this->web)('50', $this->ounce);
    app(Prices::class)->update();
    $this->postJson('/api/v1/prices', ['kind' => 'usd_egp', 'value' => '55'])->assertCreated();
    // Gold is still automatic, so it moves with the dollar I set.
    $p = ($this->prices)();
    expect($p['usd']['fixed'])->toBeTrue()->and($p['gold']['value'])->toBe('5500.000000');
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '7000', 'fixed' => true])->assertCreated();
    app(Prices::class)->update();
    $this->travel(40)->days();
    $p = ($this->prices)();
    expect($p['usd']['value'])->toBe('55.000000')->and($p['usd']['stale'])->toBeFalse()->and($p['gold']['value'])->toBe('7000.000000')->and($p['gold']['gap_is_old'])->toBeFalse();

    ($this->web)('52', $this->ounce);
    $this->postJson('/api/v1/prices/automatic', ['kind' => 'usd_egp'])->assertOk()->assertJsonPath('data.usd.value', '52.000000')->assertJsonPath('data.gold.value', '7000.000000');
});

it('measures the gap later when there was nothing to compare with', function (): void {
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '5500'])->assertCreated();
    expect(($this->prices)()['gold'])->toMatchArray(['value' => '5500.000000', 'gap' => null]);
    $this->travel(5)->hours();
    ($this->web)('50', $this->ounce);
    app(Prices::class)->updateIfDue();
    $gold = ($this->prices)()['gold'];
    expect($gold['value'])->toBe('5500.000000')->and($gold['gap']['percent'])->toBe('10.0000');
});

it('asks for a new shop price after a month, if there is gold', function (): void {
    ($this->web)('50', $this->ounce);
    app(Prices::class)->update();
    expect(($this->reminders)())->not->toContain('gold_gap');
    record('gold_buy', ['amount' => '1000', 'pieces' => [['karat' => 24, 'weight' => '1']]]);
    expect(($this->reminders)())->toContain('gold_gap');
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '5100'])->assertCreated();
    expect(($this->reminders)())->not->toContain('gold_gap');
    $this->travel(31)->days();
    expect(($this->reminders)())->toContain('gold_gap');
});

it('keeps the price of each day', function (): void {
    foreach (['2027-01-08 09:00' => '49', '2027-01-08 21:00' => '49.5', '2027-01-09 09:00' => '50'] as $at => $value) {
        Price::create(['kind' => PriceKind::UsdEgp, 'value' => $value, 'source' => 'x', 'effective_at' => $at]);
    }
    expect(($this->prices)()['usd']['history'])->toBe([['date' => '2027-01-09', 'value' => '50.000000'], ['date' => '2027-01-08', 'value' => '49.500000']]);
});

it('leaves out private data when asking for prices', function (): void {
    ($this->web)('50', $this->ounce);
    app(Prices::class)->update();
    Http::assertSentCount(2);
    Http::assertNotSent(fn ($request) => str_contains($request->url(), '?') || $request->body() !== '' && $request->body() !== '[]');
});
