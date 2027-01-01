<?php

declare(strict_types=1);

use App\Enums\PriceKind;
use App\Models\Line;
use App\Models\Price;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-02-10 12:00');
    $this->actingAs(User::factory()->create());
    foreach ([[PriceKind::Dollar, '50'], [PriceKind::Gold, '6000']] as [$kind, $value]) {
        Price::create(['kind' => $kind, 'value' => $value, 'source' => 'x', 'fixed' => false, 'priced_at' => now()]);
    }
    $this->own = fn (array $input): int => $this->postJson('/api/v1/holdings', $input)->assertCreated()->json('data.id');
    $this->page = fn (): array => $this->getJson('/api/v1/holdings')->assertOk()->json('data');
    $this->line = fn (string $ledger, string $amount, string $date = '2027-02-10', bool $drawer = false) => Line::create([
        'uuid' => Str::uuid()->toString(), 'ledger' => $ledger, 'date' => $date, 'description' => 'x', 'amount' => $amount, 'is_drawer' => $drawer,
    ]);
});

it('values each thing, and leaves house money out', function (): void {
    ($this->line)('me', '1000');
    ($this->line)('house', '777');
    ($this->own)(['name' => 'البنك', 'type' => 'amount', 'quantity' => '30000']);
    ($this->own)(['name' => 'دولار', 'type' => 'dollar', 'quantity' => '٢٠٠']);
    ($this->own)(['name' => 'دهب', 'type' => 'gold', 'quantity' => '10.125', 'karat' => 21]);
    $page = ($this->page)();
    expect($page['cash'])->toBe('1000.00')->and(array_column($page['holdings'], 'value'))->toBe(['30000.00', '10000.00', '53156.25'])
        ->and($page['holdings'][2]['price']['rate'])->toBe('5250.00')
        // 85 grams of 24k.
        ->and($page['nisab'])->toBe('510000.00')
        ->and($page['cash_counts'])->toBeTrue()->and(array_column($page['holdings'], 'counts_for_zakat'))->toBe([false, true, true]);

    $this->putJson('/api/v1/holdings/cash', ['counts' => false])->assertNoContent();
    expect(($this->page)()['cash_counts'])->toBeFalse();
});

it('keeps the notebook and the holdings apart', function (): void {
    $id = ($this->own)(['name' => 'البنك', 'type' => 'amount', 'quantity' => '30000']);
    ($this->line)('me', '-500', drawer: true);
    expect(($this->page)()['holdings'][0]['quantity'])->toBe('30000.000');
    $this->putJson("/api/v1/holdings/$id", ['quantity' => '1'])->assertNoContent();
    expect(Line::count())->toBe(1)->and(($this->page)()['cash'])->toBe('-500.00');
});

it('shows when a number was last looked at, which renaming or moving does not change', function (): void {
    $a = ($this->own)(['name' => 'أ', 'type' => 'amount', 'quantity' => '1']);
    $b = ($this->own)(['name' => 'ب', 'type' => 'amount', 'quantity' => '2']);
    $this->travel(3)->days();
    $this->putJson("/api/v1/holdings/$a", ['name' => 'ج', 'counts_for_zakat' => true])->assertNoContent();
    $this->putJson('/api/v1/holdings/order', ['ids' => [$b, $a]])->assertNoContent();
    $this->putJson("/api/v1/holdings/$b", ['quantity' => '2'])->assertNoContent();
    expect(array_map(fn (array $h): array => [$h['name'], $h['updated_on'], $h['counts_for_zakat']], ($this->page)()['holdings']))
        ->toBe([['ب', '2027-02-13', false], ['ج', '2027-02-10', true]]);
    $this->deleteJson("/api/v1/holdings/$a")->assertNoContent();
    expect(($this->page)()['holdings'])->toHaveCount(1);
});

it('takes a price for the karat it is typed for', function (): void {
    $gold = ($this->own)(['name' => 'دهب', 'type' => 'gold', 'quantity' => '10', 'karat' => 21]);
    $this->putJson("/api/v1/holdings/$gold", ['quantity' => '10', 'rate' => '5000'])->assertNoContent();
    $holding = ($this->page)()['holdings'][0];
    expect($holding['value'])->toBe('50000.00')->and($holding['price'])->toMatchArray(['rate' => '5000.00', 'fixed' => true, 'source' => 'manual']);
});

it('refuses what makes no sense', function (array $input, string $field): void {
    $this->postJson('/api/v1/holdings', $input)->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    [['name' => '', 'type' => 'amount', 'quantity' => '1'], 'name'],
    [['name' => 'x', 'type' => 'land', 'quantity' => '1'], 'type'],
    [['name' => 'x', 'type' => 'gold', 'quantity' => '1'], 'karat'],
    [['name' => 'x', 'type' => 'amount', 'quantity' => '-1'], 'quantity'],
    [['name' => 'x', 'type' => 'dollar', 'quantity' => '1', 'rate' => '0'], 'rate'],
]);

it('adds up spending by month without the drawer', function (): void {
    ($this->line)('me', '-100', '2027-01-05');
    ($this->line)('me', '-50.5', '2027-01-31');
    ($this->line)('me', '-5000', '2027-01-31', drawer: true);
    ($this->line)('me', '9000', '2027-01-01');
    ($this->line)('me', '-10');
    ($this->line)('house', '-70');
    expect(($this->page)()['spent'])->toBe(['me' => ['2027-01' => '150.50', '2027-02' => '10.00'], 'house' => ['2027-02' => '70.00']]);
});
