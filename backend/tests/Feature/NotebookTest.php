<?php

declare(strict_types=1);

use App\Models\Line;
use App\Models\Person;
use App\Models\User;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-02-10 12:00');
    $this->actingAs(User::factory()->create());
    $this->write = fn (string $amount, array $more = []): array => $this->postJson('/api/v1/lines', [
        'uuid' => Str::uuid()->toString(), 'ledger' => 'me', 'date' => '2027-02-10', 'description' => 'بن', 'amount' => $amount, ...$more,
    ])->assertCreated()->json('data');
    $this->book = fn (string $month = '2027-02'): array => $this->getJson("/api/v1/notebook?month=$month")->assertOk()->json('data');
    /** Every balance must be the plain sum of the lines that are there. */
    $this->balances = function (string $me, string $house): void {
        expect(($this->book)()['balances'])->toBe(['me' => $me, 'house' => $house]);
        foreach (['me' => $me, 'house' => $house] as $ledger => $sum) {
            expect(bcadd((string) Line::where('ledger', $ledger)->sum('amount'), '0', 2))->toBe($sum);
        }
    };
});

it('keeps both balances equal to the sum of the lines through every kind of change', function (): void {
    ($this->balances)('0.00', '0.00');
    ($this->write)('9000');
    $coffee = ($this->write)('-120.50');
    ($this->write)('-260', ['ledger' => 'house']);
    ($this->balances)('8879.50', '-260.00');

    $edit = fn (array $line, array $changes) => $this->putJson("/api/v1/lines/{$line['uuid']}", [...$line, ...$changes]);
    $coffee = $edit($coffee, ['amount' => '-100'])->assertOk()->json('data');
    ($this->balances)('8900.00', '-260.00');
    $coffee = $edit($coffee, ['ledger' => 'house'])->assertOk()->json('data');
    ($this->balances)('9000.00', '-360.00');

    $this->deleteJson("/api/v1/lines/{$coffee['uuid']}?version={$coffee['version']}")->assertNoContent();
    ($this->balances)('9000.00', '-260.00');
    // Undone, twice; the second time changes nothing.
    $this->postJson("/api/v1/lines/{$coffee['uuid']}/restore")->assertOk();
    $this->postJson("/api/v1/lines/{$coffee['uuid']}/restore")->assertOk();
    ($this->balances)('9000.00', '-360.00');
});

it('saves a line sent twice once, even after it was deleted', function (): void {
    $line = ($this->write)('-120');
    $this->postJson('/api/v1/lines', $line)->assertOk()->assertJsonPath('data.uuid', $line['uuid']);
    ($this->balances)('-120.00', '0.00');
    $this->deleteJson("/api/v1/lines/{$line['uuid']}?version=1")->assertNoContent();
    $this->postJson('/api/v1/lines', $line)->assertOk();
    $this->deleteJson("/api/v1/lines/{$line['uuid']}?version=1")->assertNoContent();
    ($this->balances)('0.00', '0.00');
    expect(Line::withTrashed()->count())->toBe(1);
});

it('refuses a change made on an outdated copy', function (): void {
    $line = ($this->write)('-120');
    $this->putJson("/api/v1/lines/{$line['uuid']}", [...$line, 'amount' => '-50'])->assertOk()->assertJsonPath('data.version', 2);
    $this->putJson("/api/v1/lines/{$line['uuid']}", [...$line, 'amount' => '-60'])->assertConflict();
    $this->deleteJson("/api/v1/lines/{$line['uuid']}?version=1")->assertConflict();
    ($this->balances)('-50.00', '0.00');
});

it('carries the balance into the next month, also after an old month is edited', function (): void {
    ($this->write)('5000', ['date' => '2026-12-31']);
    $old = ($this->write)('-300', ['date' => '2027-01-31']);
    ($this->write)('-20', ['date' => '2027-02-01']);
    ($this->write)('700', ['date' => '2027-01-15', 'ledger' => 'house']);

    expect(($this->book)()['carried'])->toBe(['me' => '4700.00', 'house' => '700.00'])
        ->and(($this->book)()['lines'])->toHaveCount(1)
        ->and(($this->book)()['first_month'])->toBe('2026-12')
        ->and(($this->book)('2027-01')['carried'])->toBe(['me' => '5000.00', 'house' => '0.00'])
        ->and(($this->book)('2026-12')['carried'])->toBe(['me' => '0.00', 'house' => '0.00']);

    $this->putJson("/api/v1/lines/{$old['uuid']}", [...$old, 'amount' => '-1000'])->assertOk();
    expect(($this->book)()['carried']['me'])->toBe('4000.00');
    // What is carried and the month's own lines always make the balance.
    ($this->balances)('3980.00', '700.00');
});

it('lists a month newest first and offers earlier descriptions of the same ledger', function (): void {
    ($this->write)('-1', ['description' => 'بن', 'date' => '2027-02-09']);
    ($this->write)('-2', ['description' => 'تاكسي', 'date' => '2027-02-10']);
    ($this->write)('-3', ['description' => 'بن', 'date' => '2027-02-09']);
    ($this->write)('-4', ['description' => 'خضار', 'ledger' => 'house', 'date' => '2027-02-08']);
    ($this->write)('5', ['description' => 'خدت من الدرج', 'is_drawer' => true, 'date' => '2027-01-31']);
    $book = ($this->book)();
    expect(array_column($book['lines'], 'amount'))->toBe(['-2.00', '-3.00', '-1.00', '-4.00'])
        ->and($book['descriptions'])->toBe(['me' => ['بن', 'تاكسي'], 'house' => ['خضار']]);
});

it('keeps people to my own spending', function (): void {
    $person = Person::create(['name' => 'شخص'])->id;
    expect(($this->write)('-40', ['person_id' => $person])['person_id'])->toBe($person)
        ->and(($this->write)('-40', ['person_id' => $person, 'ledger' => 'house'])['person_id'])->toBeNull()
        ->and(($this->write)('-40', ['person_id' => $person, 'is_drawer' => true])['person_id'])->toBeNull();

    $this->postJson('/api/v1/people', ['name' => 'شخص'])->assertUnprocessable();
    $this->postJson('/api/v1/people', ['name' => 'حد تاني'])->assertCreated();
    $this->putJson("/api/v1/people/$person", ['archived' => true])->assertNoContent();
    expect(($this->book)()['people'])->toMatchArray([['id' => $person, 'name' => 'شخص', 'archived' => true]]);
});

it('says what is missing, and accepts Arabic digits', function (): void {
    $line = ['uuid' => Str::uuid()->toString(), 'ledger' => 'me', 'date' => '2027-02-10', 'description' => 'بن'];
    $this->postJson('/api/v1/lines', $line)->assertUnprocessable()->assertJsonPath('errors.amount.0', 'اكتب المبلغ الأول');
    $this->postJson('/api/v1/lines', [...$line, 'amount' => '-0.00'])->assertUnprocessable()->assertJsonPath('errors.amount.0', 'اكتب المبلغ الأول');
    $this->postJson('/api/v1/lines', [...$line, 'amount' => '-5', 'description' => ''])->assertUnprocessable()->assertJsonPath('errors.description.0', 'اكتب البيان الأول');
    $this->postJson('/api/v1/lines', [...$line, 'amount' => -5.5])->assertUnprocessable();
    $this->postJson('/api/v1/lines', [...$line, 'amount' => '-١٬٢٥٠٫٥'])->assertCreated()->assertJsonPath('data.amount', '-1250.50');
});

it('searches all months of one ledger, whatever the spelling', function (): void {
    ($this->write)('-1', ['description' => 'قَهْوَة أحمد', 'date' => '2026-05-01']);
    ($this->write)('-2', ['description' => 'قهوه', 'date' => '2027-02-01']);
    ($this->write)('-3', ['description' => 'قهوة', 'ledger' => 'house']);
    ($this->write)('-4', ['description' => 'خصم 50%']);
    $found = fn (string $q): array => array_column($this->getJson('/api/v1/lines?'.http_build_query(['ledger' => 'me', 'q' => $q]))->assertOk()->json('data'), 'amount');
    expect($found('قهوة'))->toBe(['-2.00', '-1.00'])->and($found('احمد'))->toBe(['-1.00'])->and($found('%'))->toBe(['-4.00'])->and($found('٥٠'))->toBe(['-4.00']);
});

it('exports every line, with nothing a spreadsheet would run', function (): void {
    ($this->write)('-120.5', ['description' => '=1+1']);
    ($this->write)('500', ['description' => 'خدت من درج البيت', 'ledger' => 'house', 'is_drawer' => true]);
    $csv = $this->get('/api/v1/export/lines.csv')->assertOk()->streamedContent();
    expect($csv)->toStartWith("\u{FEFF}")->toContain("2027-02-10,فلوسي,'=1+1,-120.50,,")->toContain('"فلوس البيت","خدت من درج البيت",500.00,درج');
});
