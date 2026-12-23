<?php

declare(strict_types=1);

use App\Domain\Zakat\Hijri;
use App\Enums\PriceKind;
use App\Models\Category;
use App\Models\Operation;
use App\Models\Price;
use App\Models\Setting;
use App\Models\User;
use App\Models\ZakatChoice;
use App\Models\ZakatRecord;
use App\Support\Backups;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-01-10 09:00');
    $this->actingAs(User::factory()->create());
    $this->book = book();
    // Nisab: 85,000. Counted by default: 41,000 cash, 20,000 savings, 30,000 in dollars.
    price(PriceKind::Gold24, '1000');
    $this->zakat = fn (?string $key = null) => $this->getJson('/api/v1/zakat')->assertOk()->json($key ? "data.$key" : 'data');
    $this->line = fn (string $key) => collect(($this->zakat)('lines'))->firstWhere('key', $key);
    $this->choose = fn (string $key, ?bool $included, ?string $percent = null) => $this->putJson('/api/v1/zakat/lines', ['key' => $key, 'included' => $included, ...($percent === null ? [] : ['percent' => $percent])]);
    $this->freeze = fn (string $due, array $more = []) => $this->postJson('/api/v1/zakat/freeze', ['uuid' => (string) Str::uuid(), 'payment_uuid' => (string) Str::uuid(), 'due' => $due, ...$more]);
    $this->pay = fn (int $id, string $amount, array $more = []) => $this->postJson("/api/v1/zakat/records/$id/payments", ['uuid' => (string) Str::uuid(), 'amount' => $amount, 'account_id' => account('drawer')->id, 'date' => '2027-01-10', ...$more]);
});

/** Scenario 9. */
it('leaves undecided lines out with a warning, counts them once decided, and freezes the result', function (): void {
    $project = 'account:'.account('project')->id;
    expect(($this->zakat)())->toMatchArray(['total' => '91000.00', 'due' => '2275.00', 'reaches' => true, 'undecided' => 4, 'unpriced' => 0, 'nisab' => ['grams' => '85', 'value' => '85000.00'], 'rate' => '2.5'])
        ->and(($this->line)($project))->toMatchArray(['included' => null, 'value' => '200000.00', 'counted' => null, 'open' => true]);

    ($this->choose)($project, true, '30')->assertNoContent();
    ($this->choose)('account:'.account('profit_due')->id, true)->assertNoContent();
    ($this->choose)("account:{$this->book->person->id}", false)->assertNoContent();
    expect(($this->zakat)('undecided'))->toBe(1);
    ($this->choose)("account:{$this->book->jamiya->id}", false)->assertNoContent();
    // 91,000 + 60,000 + 2,000.
    expect(($this->zakat)())->toMatchArray(['total' => '153000.00', 'due' => '3825.00', 'undecided' => 0])->and(($this->line)($project)['counted'])->toBe('60000.00');

    // Seen before something changed.
    ($this->freeze)('2275.00')->assertJsonValidationErrors('due');
    $input = ['uuid' => (string) Str::uuid(), 'amount' => '1000', 'account_id' => account('drawer')->id, 'date' => '2027-01-10'];
    $saved = ($this->freeze)('3825.00', $input)->assertCreated()->json('data');
    expect($saved)->toMatchArray(['hijri_year' => 1448, 'due' => '3825.00', 'paid' => '1000.00', 'left' => '2825.00'])
        ->and(balance('drawer'))->toBe('39000.00')->and(counted()['expense'])->toBe('1000.00')
        ->and(Operation::latest('id')->first()->category_id)->toBe(Category::where('system_key', 'zakat')->value('id'));
    // Sent twice.
    expect(($this->freeze)('3825.00', $input)->json('data.id'))->toBe($saved['id'])->and(balance('drawer'))->toBe('39000.00');
    ($this->freeze)('3800.00')->assertJsonValidationErrors('hijri_year');

    // Another instalment, from dollars.
    $this->travelTo('2027-02-01 09:00');
    ($this->pay)($saved['id'], '10', ['account_id' => account('usd_bank')->id, 'date' => '2027-02-01'])->assertCreated();
    price(PriceKind::Gold24, '9999');
    ($this->choose)($project, false);
    $record = $this->getJson("/api/v1/zakat/records/{$saved['id']}")->assertOk()->json('data');
    expect($record)->toMatchArray(['paid' => '1500.00', 'left' => '2325.00', 'due' => '3825.00'])->and($record['payments'])->toHaveCount(2)
        ->and($record['snapshot'])->toMatchArray(['total' => '153000.00', 'prices' => ['usd_egp' => '50.000000', 'gold_24k' => '1000.000000']])
        ->and(collect($record['snapshot']['lines'])->firstWhere('key', $project))->toMatchArray(['value' => '200000.00', 'percent' => '30.00', 'counted' => '60000.00']);
});

it('remembers and forgets a choice, and asks about a debt separately from a loan', function (): void {
    $person = $this->book->person;
    ($this->choose)("account:{$person->id}", true, '50')->assertNoContent();
    expect(($this->line)("account:{$person->id}")['counted'])->toBe('5000.00');
    ($this->choose)("account:{$person->id}", false);
    expect(($this->line)("account:{$person->id}"))->toMatchArray(['included' => false, 'percent' => '50.00']);
    ($this->choose)("account:{$person->id}", null);
    expect(($this->line)("account:{$person->id}")['included'])->toBeNull();

    // Now I owe them: a debt counts against the total by itself.
    transfer($person, 'drawer', '13000');
    expect(($this->line)("debt:{$person->id}"))->toMatchArray(['value' => '-3000.00', 'included' => true, 'counted' => '-3000.00', 'group' => 'debt'])
        ->and(($this->zakat)('total'))->toBe('101000.00');

    ($this->choose)("debt:{$person->id}", true, '100.5')->assertJsonValidationErrors('percent');
    ($this->choose)('account:999999', true)->assertJsonValidationErrors('key');
    ($this->choose)('account:'.account('house_drawer')->id, true)->assertJsonValidationErrors('key');
});

it('is not due below nisab, and says so when a price is missing', function (): void {
    $this->putJson('/api/v1/settings', ['zakat_nisab_grams' => '91.001', 'zakat_rate' => '2.577'])->assertNoContent();
    expect(($this->zakat)())->toMatchArray(['reaches' => false, 'due' => '0.00']);
    // Reached exactly.
    $this->putJson('/api/v1/settings', ['zakat_nisab_grams' => '91'])->assertNoContent();
    expect(($this->zakat)())->toMatchArray(['reaches' => true, 'due' => '2345.07']);
    $this->putJson('/api/v1/settings', ['zakat_nisab_grams' => null, 'zakat_rate' => null])->assertNoContent();
    expect(($this->zakat)())->toMatchArray(['rate' => '2.5', 'due' => '2275.00']);
    $this->putJson('/api/v1/settings', ['zakat_rate' => '0'])->assertJsonValidationErrors('zakat_rate');

    Price::query()->delete();
    expect(($this->zakat)())->toMatchArray(['reaches' => null, 'due' => null, 'unpriced' => 2, 'total' => '61000.00']);
    ($this->freeze)('0.00')->assertJsonValidationErrors('due');
});

it('lists gold lot by lot', function (): void {
    $lot = record('gold_buy', ['on' => 'drawer', 'amount' => '9000', 'pieces' => [['karat' => 21, 'weight' => '8', 'description' => 'ring']]]);
    expect(($this->line)("gold:{$lot->id}"))->toMatchArray(['value' => '7000.00', 'included' => true, 'name' => 'ring 8 جم عيار 21']);
});

it('keeps older years, and protects a year that has payments', function (): void {
    $year = ['uuid' => (string) Str::uuid(), 'hijri_year' => '1446', 'due' => '1500', 'paid_before' => '1500'];
    $id = $this->postJson('/api/v1/zakat/records', $year)->assertCreated()->json('data.id');
    expect($this->postJson('/api/v1/zakat/records', $year)->json('data.id'))->toBe($id)->and(($this->zakat)('records.0'))->toMatchArray(['hijri_year' => 1446, 'left' => '0.00', 'by_hand' => true]);
    $this->postJson('/api/v1/zakat/records', [...$year, 'uuid' => (string) Str::uuid()])->assertJsonValidationErrors('hijri_year');
    $this->postJson('/api/v1/zakat/records', [...$year, 'hijri_year' => '1449'])->assertJsonValidationErrors('hijri_year');
    $this->putJson("/api/v1/zakat/records/$id", [...$year, 'due' => '1600'])->assertOk()->assertJsonPath('data.left', '100.00');

    ($this->pay)($id, '100')->assertCreated()->assertJsonPath('data.left', '0.00');
    $payment = Operation::latest('id')->first();
    // An edit from the history keeps it on the same year.
    $this->putJson("/api/v1/operations/{$payment->id}/amount", ['amount' => '60', 'date' => '2027-01-09', 'note' => null, 'version' => 1])->assertOk();
    expect($this->getJson("/api/v1/zakat/records/$id")->json('data.left'))->toBe('40.00');
    $this->deleteJson("/api/v1/zakat/records/$id")->assertJsonValidationErrors('record');

    $this->deleteJson("/api/v1/operations/{$payment->id}?version=2")->assertNoContent();
    $this->deleteJson("/api/v1/zakat/records/$id")->assertNoContent();
    // Undoing that payment now brings back plain spending.
    $this->postJson("/api/v1/operations/{$payment->id}/restore")->assertOk();
    expect(counted()['expense'])->toBe('60.00')->and($payment->fresh()->zakat_record_id)->toBeNull();

    $frozen = ($this->freeze)('2273.50')->assertCreated()->json('data.id');
    $this->putJson("/api/v1/zakat/records/$frozen", $year)->assertJsonValidationErrors('record');
});

it('knows the Hijri date and reminds a week before Ramadan', function (): void {
    expect(Hijri::of('2027-02-08'))->toBe(['year' => 1448, 'month' => 9, 'day' => 1])->and(Hijri::label('2026-12-23'))->toContain('رجب')
        ->and(Hijri::ramadan('2027-01-10'))->toBe(['year' => 1448, 'date' => '2027-02-08', 'days' => 29])
        ->and(Hijri::ramadan('2027-02-20'))->toBe(['year' => 1448, 'date' => '2027-02-08', 'days' => 0])
        ->and(Hijri::ramadan('2027-03-20')['year'])->toBe(1449);
    $asked = function (string $day): int {
        $this->travelTo("$day 09:00");

        return collect($this->getJson('/api/v1/summary')->json('data.reminders'))->where('kind', 'zakat')->count();
    };
    expect($asked('2027-01-31'))->toBe(0)->and($asked('2027-02-01'))->toBe(1)->and($asked('2027-02-25'))->toBe(1)->and($asked('2027-03-20'))->toBe(0);
    ZakatRecord::create(['uuid' => (string) Str::uuid(), 'hijri_year' => 1448, 'due' => '1', 'paid_before' => '1']);
    expect($asked('2027-02-01'))->toBe(0);
});

it('forgets zakat years and choices when the trial data is cleared', function (): void {
    $id = ($this->freeze)('2275.00')->json('data.id');
    ($this->pay)($id, '5');
    ($this->choose)('account:'.account('project')->id, true);
    $this->mock(Backups::class)->shouldReceive('make')->andReturnTrue();
    $this->artisan('app:clear-data')->expectsQuestion('Type "clear" to go on', 'clear')->assertSuccessful();
    expect(ZakatRecord::count())->toBe(0)->and(ZakatChoice::count())->toBe(0)->and(Setting::read('setup_done'))->toBeNull();
});
