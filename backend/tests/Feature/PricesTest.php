<?php

declare(strict_types=1);

use App\Domain\Prices\Prices;
use App\Models\Price;
use App\Models\User;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->travelTo('2027-01-10 09:00');
    $this->actingAs(User::factory()->create());
    /** What the websites answer from now on; null is a failure. */
    $this->web = function (?string $usd, ?string $ounce, ?string $usdBackup = null, ?string $gramBackup = null): void {
        Http::swap(new Factory);
        $at = now()->toIso8601String();
        Http::fake([
            'open.er-api.com/*' => $usd === null ? Http::response('', 500) : Http::response(['time_last_update_unix' => now()->timestamp, 'rates' => ['EGP' => (float) $usd]]),
            'cdn.jsdelivr.net/*' => $usdBackup === null ? Http::response('<html>') : Http::response(['date' => now()->format('Y-m-d'), 'usd' => ['egp' => (float) $usdBackup]]),
            'api.gold-api.com/*' => $ounce === null ? Http::response('', 429) : Http::response(['price' => (float) $ounce, 'updatedAt' => $at]),
            'api.goldprice.dev/*' => $gramBackup === null ? Http::response([]) : Http::response(['price_gram_24k' => $gramBackup, 'timestamp' => $at]),
        ]);
    };
    $this->run = fn () => app(Prices::class)->updateIfDue();
    $this->prices = fn (): array => Price::query()->get()->mapWithKeys(fn (Price $p): array => [$p->kind->value => (string) $p->value])->sortKeys()->all();
    // An ounce at 3,110.34768 dollars is 100 dollars a gram: 5,000 pounds at 50.
    $this->ounce = '3110.34768';
});

it('fetches once a day, and follows a jump without asking', function (): void {
    ($this->web)('50', $this->ounce);
    ($this->run)();
    expect(($this->prices)())->toBe(['dollar' => '50.000000', 'gold' => '5000.000000']);
    Http::assertSentCount(2);
    Http::assertNotSent(fn ($request) => str_contains($request->url(), '?') || $request->body() !== '' && $request->body() !== '[]');

    ($this->web)('80', $this->ounce);
    $this->travel(22)->hours();
    ($this->run)();
    Http::assertSentCount(0);
    $this->travel(1)->hours();
    $this->travel(1)->minutes();
    ($this->run)();
    expect(($this->prices)())->toBe(['dollar' => '80.000000', 'gold' => '8000.000000']);
});

it('turns to the second source, and keeps the last price when both fail', function (): void {
    ($this->web)(null, null, usdBackup: '50', gramBackup: '100');
    ($this->run)();
    expect(($this->prices)())->toBe(['dollar' => '50.000000', 'gold' => '5000.000000']);

    ($this->web)(null, null);
    $this->travel(2)->days();
    ($this->run)();
    expect(($this->prices)())->toBe(['dollar' => '50.000000', 'gold' => '5000.000000']);
    // Tried again an hour later.
    $this->travel(1)->hours();
    ($this->web)('51', $this->ounce);
    ($this->run)();
    expect(($this->prices)()['dollar'])->toBe('51.000000');
});

it('does not trust a website that stopped updating or answers nonsense', function (): void {
    Http::swap(new Factory);
    Http::fake([
        'open.er-api.com/*' => Http::response(['time_last_update_unix' => now()->subDays(9)->timestamp, 'rates' => ['EGP' => 50]]),
        'cdn.jsdelivr.net/*' => Http::response(['date' => now()->format('Y-m-d'), 'usd' => ['egp' => 'abc']]),
        'api.gold-api.com/*' => Http::response(['price' => 0, 'updatedAt' => now()->toIso8601String()]),
        'api.goldprice.dev/*' => Http::failedConnection(),
    ]);
    ($this->run)();
    expect(Price::count())->toBe(0);
});

it('keeps a price I typed until I choose automatic again', function (): void {
    ($this->web)('50', $this->ounce);
    // The first dollar item fetches the prices without waiting for the daily run.
    $id = $this->postJson('/api/v1/holdings', ['name' => 'دولار', 'type' => 'dollar', 'quantity' => '10'])->assertCreated()->json('data.id');
    expect(($this->prices)()['dollar'])->toBe('50.000000');
    $this->putJson("/api/v1/holdings/$id", ['quantity' => '10', 'rate' => '٥٥'])->assertNoContent();

    $this->travel(40)->days();
    ($this->web)('52', $this->ounce);
    ($this->run)();
    // Gold stays automatic, and is worked out with my dollar.
    expect(($this->prices)())->toBe(['dollar' => '55.000000', 'gold' => '5500.000000']);

    // No answer at first: my price stays in use, and the next run replaces it.
    ($this->web)(null, null);
    $this->postJson('/api/v1/prices/automatic', ['kind' => 'dollar'])->assertNoContent();
    expect(($this->prices)()['dollar'])->toBe('55.000000');
    ($this->web)('52', $this->ounce);
    ($this->run)();
    expect(($this->prices)()['dollar'])->toBe('52.000000');
});
