<?php

declare(strict_types=1);

use App\Models\Category;
use App\Models\Operation;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-01-15 10:00');
    $this->book = book();
    $this->actingAs(User::factory()->create());
    $this->send = fn (array $input) => $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'expense', 'date' => '2027-01-15', 'account_id' => account('pocket')->id, 'description' => 'قهوة', ...$input]);
});

it('records an expense from an amount and a description, in either script', function (): void {
    ($this->send)(['amount' => '١٬٢٥٠٫٥', 'account_id' => account('drawer')->id])->assertCreated()->assertJsonPath('data.input.amount', '1250.5');
    expect(balance('drawer'))->toBe('38749.50');

    ($this->send)(['amount' => '5', 'description' => ''])->assertJsonValidationErrors('description');
    ($this->send)(['amount' => '1e3'])->assertJsonValidationErrors('amount');
    ($this->send)(['amount' => '0'])->assertJsonValidationErrors('amount');
    ($this->send)(['amount' => 5])->assertJsonValidationErrors('amount');
    ($this->send)(['amount' => '5', 'type' => 'opening'])->assertJsonValidationErrors('type');
});

it('answers a repeated send with what the first one saved', function (): void {
    $uuid = (string) Str::uuid();
    $first = ($this->send)(['uuid' => $uuid, 'amount' => '10'])->assertCreated()->json('data.id');
    ($this->send)(['uuid' => $uuid, 'amount' => '10'])->assertOk()->assertJsonPath('data.id', $first);
    expect(balance('pocket'))->toBe('990.00');
});

it('asks before going below zero, and tells that apart from an outdated copy', function (): void {
    ($this->send)(['amount' => '1500'])->assertStatus(409)->assertJsonPath('kind', 'negative_balance')->assertJsonCount(1, 'warnings')
        // What is missing, to be brought from the drawer first.
        ->assertJsonPath('short', [['account_id' => account('pocket')->id, 'amount' => '500.00']]);
    $op = ($this->send)(['amount' => '1500', 'accept_negative' => true])->assertCreated()->json('data');

    $edit = fn (int $version) => $this->putJson("/api/v1/operations/{$op['id']}", ['type' => 'expense', 'date' => '2027-01-14', 'account_id' => account('pocket')->id, 'description' => 'شاي', 'amount' => '20', 'version' => $version]);
    $edit(1)->assertOk()->assertJsonPath('data.version', 2);
    $edit(1)->assertStatus(409)->assertJsonPath('kind', 'stale');
    expect(balance('pocket'))->toBe('980.00');

    $this->deleteJson("/api/v1/operations/{$op['id']}?version=2")->assertNoContent();
    expect(balance('pocket'))->toBe('1000.00');
    $this->postJson("/api/v1/operations/{$op['id']}/restore")->assertOk();
    expect(balance('pocket'))->toBe('980.00');
});

it('says in one sentence what a transfer does, and saves nothing while saying it', function (): void {
    $preview = fn (array $input) => $this->postJson('/api/v1/operations/preview', ['type' => 'transfer', 'date' => '2027-01-15', ...$input]);
    $clean = fn (string $s): string => preg_replace('/[\x{2066}\x{2069}]/u', '', $s);

    $plain = $preview(['account_id' => account('drawer')->id, 'to_account_id' => account('savings')->id, 'amount' => '5000', 'fee' => '5'])->assertOk()->json('data');
    expect($clean($plain['sentence']))->toBe('هيطلع 5,000 جنيه من الدرج ويدخل مدخرات الحساب، ومش هيتحسب مصروف. والرسوم 5 جنيه هتتحسب مصروف.')
        ->and($plain['movements'][0])->toMatchArray(['before' => '40000.00', 'change' => '-5005.00', 'after' => '34995.00']);

    $lend = $preview(['account_id' => account('drawer')->id, 'to_account_id' => $this->book->person->id, 'amount' => '500'])->json('data.sentence');
    expect($clean($lend))->toBe('هيطلع 500 جنيه من الدرج ويدخل Person A، وPerson A هيبقى عليه ليك 10,500 جنيه.');

    $usd = $preview(['account_id' => account('usd_bank')->id, 'to_account_id' => account('drawer')->id, 'amount' => '100'])->json('data');
    expect($usd['to_amount'])->toBe('5000.00')->and($usd['rate'])->toBe('50.000000');

    $preview(['account_id' => account('pocket')->id, 'to_account_id' => account('house_week')->id, 'amount' => '10'])->assertJsonValidationErrors('as_loan');
    $preview(['account_id' => account('pocket')->id, 'to_account_id' => account('savings')->id, 'amount' => '5000'])->assertOk()->assertJsonCount(1, 'data.warnings');
    expect(Operation::whereIn('type', ['transfer', 'exchange', 'person_out'])->count())->toBe(0)->and(balance('drawer'))->toBe('40000.00');
});

it('previews an edit against the balances without the old version', function (): void {
    $op = transfer('drawer', 'pocket', '1000');
    $data = $this->postJson('/api/v1/operations/preview', ['type' => 'transfer', 'date' => '2027-01-15', 'account_id' => account('drawer')->id, 'to_account_id' => account('pocket')->id, 'amount' => '300', 'replacing' => $op->id])->assertOk()->json('data');

    expect($data['movements'][0]['before'])->toBe('40000.00')->and($data['movements'][0]['after'])->toBe('39700.00')->and(balance('drawer'))->toBe('39000.00');
});

it('finds operations by any mix of filters and adds them up', function (): void {
    $food = Category::where('system_key', 'food')->sole();
    ($this->send)(['amount' => '60', 'description' => 'قهوة في أحمد', 'category_id' => $food->id]);
    ($this->send)(['amount' => '40', 'description' => 'مواصلات', 'note' => 'رايح للقهوة', 'date' => '2027-01-12']);
    ($this->send)(['amount' => '300', 'description' => 'خضار', 'type' => 'house_expense', 'account_id' => account('house_week')->id]);
    transfer('drawer', 'savings', '700');
    $find = fn (string $query) => $this->getJson('/api/v1/operations?'.preg_replace_callback('/[^\x00-\x7F ]+| /u', fn (array $m): string => rawurlencode($m[0]), $query))->assertOk();

    $find('q=قهوه')->assertJsonCount(2, 'data')->assertJsonPath('totals.personal.expense', '100.00');
    $find('q=احمد قهوه')->assertJsonCount(1, 'data');
    $find('q=اكل')->assertJsonCount(1, 'data');
    $find('q=%25')->assertJsonCount(0, 'data');
    $find('scope=household')->assertJsonCount(1, 'data')->assertJsonPath('totals.household.expense', '300.00');
    $find('category_id=none')->assertJsonCount(2, 'data');
    $find("category_id={$food->id}")->assertJsonCount(1, 'data');
    $find('group=transfer')->assertJsonCount(1, 'data')->assertJsonPath('data.0.type', 'transfer');
    $find('account_id='.account('savings')->id.'&group=transfer')->assertJsonCount(1, 'data');
    $find('from=2027-01-13&group=expense')->assertJsonCount(2, 'data');
    $find('min=50&max=٣٠٠&group=expense')->assertJsonCount(2, 'data');
    $find("person_id={$this->book->person->person_id}")->assertJsonCount(1, 'data');
});

it('remembers what a description was last saved with, and its category for good', function (): void {
    $food = Category::where('system_key', 'food')->sole();
    ($this->send)(['amount' => '60', 'category_id' => $food->id]);
    ($this->send)(['amount' => '75', 'description' => 'قهوه', 'account_id' => account('drawer')->id]);
    ($this->send)(['amount' => '1', 'description' => 'لبان']);
    transfer('drawer', 'pocket', '200');
    transfer('drawer', 'pocket', '500');
    transfer('drawer', 'savings', '900');

    $data = $this->getJson('/api/v1/bootstrap')->assertOk()->json('data');
    expect($data['descriptions'][0])->toBe(['type' => 'expense', 'description' => 'قهوه', 'times' => 2, 'category_id' => $food->id, 'person_id' => null, 'account_id' => account('drawer')->id, 'amount' => '75'])
        ->and($data['transfers'][0])->toBe(['from' => account('drawer')->id, 'to' => account('pocket')->id, 'amounts' => ['500', '200'], 'as_loan' => null])
        ->and($data['usd']['value'])->toBe('50.000000');
});

it('files everything with one description under a category at once', function (): void {
    foreach (['10', '20'] as $amount) {
        ($this->send)(['amount' => $amount]);
    }
    $row = $this->getJson('/api/v1/categories/uncategorised')->assertOk()->assertJsonCount(1, 'data')->json('data.0');
    expect($row['times'])->toBe(2)->and($row['total'])->toBe('30.00');

    $this->postJson('/api/v1/categories/categorise', ['key' => $row['key'], 'category_id' => Category::where('system_key', 'food')->sole()->id])->assertNoContent();
    $this->getJson('/api/v1/categories/uncategorised')->assertJsonCount(0, 'data');
    expect(balance('pocket'))->toBe('970.00');
});

it('manages wallets, people and categories without losing anything', function (): void {
    $wallet = $this->postJson('/api/v1/accounts', ['kind' => 'wallet', 'name' => 'محفظة تانية', 'currency' => 'EGP'])->assertCreated()->json('data.id');
    $this->postJson('/api/v1/accounts', ['kind' => 'wallet', 'name' => 'محفظه تانيه', 'currency' => 'EGP'])->assertJsonValidationErrors('name');
    $this->putJson("/api/v1/accounts/$wallet", ['archived' => true])->assertOk()->assertJsonPath('data.archived', true);
    $this->putJson('/api/v1/accounts/'.account('drawer')->id, ['archived' => true])->assertJsonValidationErrors('archived');
    $this->putJson('/api/v1/accounts/'.account('house_week')->id, ['archived' => true])->assertJsonValidationErrors('archived');
    $this->putJson('/api/v1/accounts/'.account('drawer')->id, ['name' => 'المكتب'])->assertJsonPath('data.name', 'المكتب');

    $person = $this->postJson('/api/v1/accounts', ['kind' => 'person', 'name' => 'Person C', 'currency' => 'EGP'])->assertCreated()->json('data.person_id');
    expect($person)->not->toBeNull();
    $this->postJson('/api/v1/people', ['name' => 'person c'])->assertJsonValidationErrors('name');

    $this->postJson('/api/v1/categories', ['name' => 'أكل', 'direction' => 'expense'])->assertJsonValidationErrors('name');
    $this->putJson('/api/v1/categories/'.Category::where('system_key', 'fees')->sole()->id, ['archived' => true])->assertJsonValidationErrors('archived');
    $this->postJson('/api/v1/prices', ['kind' => 'usd_egp', 'value' => '٥١٫٢٥'])->assertCreated()->assertJsonPath('data.value', '51.250000');
    $this->postJson('/api/v1/prices', ['kind' => 'usd_egp', 'value' => '0'])->assertJsonValidationErrors('value');
});
