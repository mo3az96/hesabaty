<?php

declare(strict_types=1);

use App\Models\Account;
use App\Models\Operation;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-01-10 09:00');
    $this->actingAs(User::factory()->create());
    Setting::write('setup_done', true);
    opening('drawer', '50000');
    $this->open = fn (array $input) => $this->postJson('/api/v1/person-accounts', ['uuid' => (string) Str::uuid(), 'name' => 'Person A', 'currency' => 'EGP', 'is_loan' => false, 'date' => '2027-01-10', ...$input]);
    $this->person = fn (int $id) => collect($this->getJson('/api/v1/wealth')->assertOk()->json('data.people'))->firstWhere('id', $id);
    $this->statement = fn (int $id) => $this->getJson("/api/v1/accounts/$id/statement")->assertOk();
});

it('does not count a debt that was given up as repaid', function (): void {
    $id = ($this->open)(['is_loan' => true, 'amount' => '10000', 'account_id' => account('drawer')->id])->assertCreated()->json('data.id');
    transfer(Account::findOrFail($id), 'drawer', '4000');
    record('write_off', ['on' => Account::findOrFail($id), 'amount' => '6000']);
    expect(($this->person)($id))->toMatchArray(['balance' => '0.00', 'loan' => ['amount' => '10000.00', 'repaid' => '4000.00']]);
});

/** Scenario 6. */
it('follows a loan repaid in parts and a current account that turns around', function (): void {
    $worth = worth();
    $id = ($this->open)(['is_loan' => true, 'amount' => '10000', 'account_id' => account('drawer')->id, 'due_date' => '2027-03-01'])->assertCreated()->json('data.id');
    $loan = Account::findOrFail($id);
    expect(balance('drawer'))->toBe('40000.00')->and(worth())->toBe($worth)->and(($this->person)($id))->toMatchArray(['balance' => '10000.00', 'is_loan' => true, 'due_date' => '2027-03-01', 'loan' => ['amount' => '10000.00', 'repaid' => '0.00']]);

    transfer($loan, 'drawer', '4000', ['date' => '2027-02-01']);
    expect(($this->person)($id)['loan'])->toBe(['amount' => '10000.00', 'repaid' => '4000.00'])->and(worth())->toBe($worth);
    $due = fn () => collect($this->getJson('/api/v1/summary')->json('data.reminders'))->where('kind', 'loan')->count();
    expect($due())->toBe(0);
    $this->travelTo('2027-03-01 09:00');
    expect($due())->toBe(1);
    transfer($loan, 'drawer', '6000', ['date' => '2027-03-01']);
    expect($due())->toBe(0)->and(($this->person)($id)['balance'])->toBe('0.00')->and(balance('drawer'))->toBe('50000.00')->and(counted())->toBe(['income' => '0.00', 'expense' => '0.00']);
    $lines = array_values(($this->statement)($id)->json('lines'));
    expect(array_column($lines, 'balance'))->toBe(['10000.00', '6000.00', '0.00']);

    // "ليك 1,550", then they pay for something of mine and it is "عليك".
    $id = ($this->open)(['name' => 'Person B'])->assertCreated()->json('data.id');
    $current = Account::findOrFail($id);
    transfer('drawer', $current, '1550', ['date' => '2027-03-02']);
    expect(($this->person)($id)['balance'])->toBe('1550.00');
    record('expense', ['on' => $current, 'amount' => '2000', 'description' => 'x', 'date' => '2027-03-03']);
    expect(($this->person)($id)['balance'])->toBe('-450.00')->and(array_column(array_values(($this->statement)($id)->json('lines')), 'balance'))->toBe(['1550.00', '-450.00'])
        ->and(counted()['expense'])->toBe('2000.00')->and(worth())->toBe('48000.00');
});

it('opens a loan I took, one from before the app, and a second one of the same person', function (): void {
    $input = ['is_loan' => true, 'amount' => '3000', 'i_owe' => true, 'account_id' => account('drawer')->id, 'uuid' => (string) Str::uuid()];
    $id = ($this->open)($input)->json('data.id');
    expect(balance('drawer'))->toBe('53000.00')->and(($this->person)($id))->toMatchArray(['balance' => '-3000.00', 'loan' => ['amount' => '3000.00', 'repaid' => '0.00']]);
    // Sent twice.
    expect(($this->open)($input)->assertCreated()->json('data.id'))->toBe($id)->and(Account::where('kind', 'person')->count())->toBe(1);

    $before = ['is_loan' => true, 'amount' => '700', 'uuid' => (string) Str::uuid()];
    $second = ($this->open)($before)->assertCreated()->json('data.id');
    expect(($this->open)($before)->json('data.id'))->toBe($second)->and(Account::findOrFail($second)->name)->toBe('سلفة Person A')->and(balance('drawer'))->toBe('53000.00')
        ->and(($this->person)($second)['balance'])->toBe('700.00')->and(Account::findOrFail($second)->person_id)->toBe(Account::findOrFail($id)->person_id);

    ($this->open)([])->assertJsonValidationErrors('name');
    ($this->open)(['name' => 'C', 'is_loan' => true])->assertJsonValidationErrors('amount');
    ($this->open)(['name' => 'C', 'amount' => '5', 'currency' => 'USD', 'account_id' => account('drawer')->id])->assertJsonValidationErrors('account_id');
    ($this->open)(['name' => 'C', 'amount' => '99999', 'account_id' => account('drawer')->id])->assertConflict();
    expect(Account::where('name', 'C')->exists())->toBeFalse();
    $this->putJson("/api/v1/person-accounts/$id", ['name' => 'سلفة Person A', 'is_loan' => true])->assertJsonValidationErrors('name');
    $this->putJson("/api/v1/person-accounts/$id", ['name' => 'Person A', 'is_loan' => false, 'due_date' => null])->assertOk();
    expect(($this->person)($id)['is_loan'])->toBeFalse();
});

it('writes off what will not come back', function (): void {
    $id = ($this->open)(['is_loan' => true, 'amount' => '1000', 'account_id' => account('drawer')->id])->json('data.id');
    $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'write_off', 'account_id' => $id, 'amount' => '1000', 'date' => '2027-01-10'])->assertCreated();
    expect(($this->person)($id)['balance'])->toBe('0.00')->and(counted()['expense'])->toBe('1000.00');
});

it('records a yearly distribution, partly reinvested', function (): void {
    opening('project', '100000');
    Setting::write('profit_rate', '1');
    $send = fn (array $input) => $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'distribution', 'date' => '2027-01-10', 'amount' => '9000', ...$input]);
    $send(['reinvested' => '5000', 'account_id' => account('drawer')->id])->assertCreated();
    $send(['amount' => '1000', 'reinvested' => '1000'])->assertCreated();
    $send(['reinvested' => '10000', 'account_id' => account('drawer')->id])->assertJsonValidationErrors('reinvested');
    $send(['reinvested' => '5000'])->assertJsonValidationErrors('account_id');
    $send(['type' => 'expense', 'description' => 'x', 'account_id' => account('drawer')->id, 'reinvested' => '5'])->assertJsonValidationErrors('reinvested');
    $project = $this->getJson('/api/v1/wealth')->json('data.project');
    // What was put back earns only after two months.
    expect(balance('drawer'))->toBe('54000.00')->and(balance('project'))->toBe('106000.00')->and($project)->toMatchArray(['earning' => '100000.00', 'this_year' => '10000.00', 'next_profit' => '1000.00'])
        ->and(array_column($project['deposits'], 'earns_from'))->toBe(['2027-01-01', '2027-03-10', '2027-03-10']);
});

it('sells gold by the piece and by weight, and shows what was gained', function (): void {
    record('gold_buy', ['on' => 'drawer', 'amount' => '20000', 'date' => '2027-01-05', 'pieces' => [['karat' => 21, 'weight' => '4'], ['karat' => 21, 'weight' => '4']]]);
    $gold = fn () => $this->getJson('/api/v1/wealth')->json('data.gold');
    [$a, $b] = array_column($gold()['lots'][0]['pieces'], 'id');
    $sell = fn (array $input) => $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'gold_sell', 'date' => '2027-01-10', 'account_id' => account('drawer')->id, ...$input]);

    $sell(['amount' => '12500', 'date' => '2027-01-04', 'sold' => [['piece_id' => $a, 'weight' => '4']]])->assertJsonValidationErrors('date');
    $sell(['amount' => '12500'])->assertJsonValidationErrors('sold');
    $sell(['amount' => '12500', 'sold' => [['piece_id' => $a, 'weight' => '4.001']]])->assertJsonValidationErrors('sold');
    $id = $sell(['amount' => '18000', 'sold' => [['piece_id' => $a, 'weight' => '4'], ['piece_id' => $b, 'weight' => '2']]])->assertCreated()->json('data.id');

    expect(balance('drawer'))->toBe('48000.00')->and($gold())->toMatchArray(['total' => ['cost' => '5000.00', 'value' => null, 'gain' => null, 'fine' => '1.750']])
        ->and($gold()['sales'][0])->toMatchArray(['weight' => '6.000', 'proceeds' => '18000.00', 'gain' => '3000.00'])
        ->and($gold()['lots'][0]['sold'])->toBeTrue()->and(counted())->toBe(['income' => '0.00', 'expense' => '0.00']);
    $this->deleteJson("/api/v1/operations/$id?version=1")->assertNoContent();
    expect($gold()['total']['cost'])->toBe('20000.00')->and($gold()['sales'])->toBe([]);
});

it('keeps the history of a valuation', function (): void {
    $send = fn (string $method, string $path, string $value, string $date) => $this->json($method, "/api/v1/$path", ['name' => 'Land', 'total_value' => $value, 'share_percent' => '50', 'date' => $date])->assertSuccessful();
    $id = $send('POST', 'assets', '100000', '2026-06-01')->json('data.id');
    $send('PUT', "assets/$id", '140000', '2027-01-01');
    $asset = fn () => $this->getJson('/api/v1/wealth')->json('data.assets.0');
    expect(array_column($asset()['history'], 'share_value'))->toBe(['70000.00', '50000.00']);
    $this->deleteJson("/api/v1/assets/$id/valuations/2027-01-01")->assertNoContent();
    expect($asset()['share_value'])->toBe('50000.00');
    $this->deleteJson("/api/v1/assets/$id/valuations/2026-06-01")->assertJsonValidationErrors('date');
});

it('lets the profit rate be cleared', function (): void {
    $this->putJson('/api/v1/setup', ['profit_rate' => '1'])->assertNoContent();
    $this->putJson('/api/v1/setup', ['profit_rate' => null])->assertNoContent();
    expect(Setting::read('profit_rate'))->toBeNull()->and(Operation::where('type', 'profit')->count())->toBe(0);
});
