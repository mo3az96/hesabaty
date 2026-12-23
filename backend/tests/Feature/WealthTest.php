<?php

declare(strict_types=1);

use App\Domain\Wealth\ProjectProfit;
use App\Domain\Wealth\Stake;
use App\Models\Account;
use App\Models\Operation;
use App\Models\Setting;
use App\Models\User;
use App\Support\Backups;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
    $this->setup = fn (array $input) => $this->putJson('/api/v1/setup', $input);
    $this->jamiya = fn (array $more = []) => $this->postJson('/api/v1/jamiyas', [
        'name' => 'Circle', 'instalment' => '1000', 'months' => 10, 'start_month' => '2026-11-01', 'my_turn' => 4, 'fed_by_profit' => true, 'paid_before' => 2, ...$more,
    ]);
    $this->status = fn () => $this->getJson('/api/v1/wealth')->assertOk()->json('data.jamiyas.0');
    $this->reminders = fn (string $kind) => collect($this->getJson('/api/v1/summary')->json('data.reminders'))->where('kind', $kind)->values()->all();
});

/** Scenario 1. */
it('sets up everything on the last day of the year and arrives at the total worked out by hand', function (): void {
    $this->travelTo('2026-12-31 20:00');
    $id = fn (string $key): int => account($key)->id;
    expect($this->getJson('/api/v1/setup')->json('data'))->toBe(['opening_date' => '2027-01-01', 'done' => false, 'profit_rate' => null, 'balances' => []])
        ->and(($this->reminders)('setup'))->toHaveCount(1);

    ($this->setup)(['balances' => [$id('pocket') => '١٬٥٠٠', $id('drawer') => '20000', $id('savings') => '30000', $id('usd_bank') => '200', $id('house_drawer') => '5000']])->assertNoContent();
    $this->postJson('/api/v1/prices', ['kind' => 'usd_egp', 'value' => '50'])->assertCreated();
    // 21k at 7,000 is 8,000 for 24k.
    $this->postJson('/api/v1/prices', ['kind' => 'gold_24k', 'value' => '7000', 'karat' => 21])->assertCreated()->assertJsonPath('data.value', '8000.000000');
    $this->postJson('/api/v1/gold', ['uuid' => (string) Str::uuid(), 'amount' => '60000', 'date' => '2025-03-10', 'storage_place' => 'x', 'pieces' => [['karat' => 21, 'weight' => '8'], ['karat' => 24, 'weight' => '2.5']]])->assertCreated();
    ($this->setup)(['profit_rate' => '1', 'balances' => [$id('project') => '100000', $id('profit_due') => '0']])->assertNoContent();
    ($this->jamiya)()->assertCreated();
    $person = $this->postJson('/api/v1/accounts', ['kind' => 'person', 'name' => 'Person A', 'currency' => 'EGP'])->json('data.id');
    $other = $this->postJson('/api/v1/accounts', ['kind' => 'person', 'name' => 'Person B', 'currency' => 'USD'])->json('data.id');
    ($this->setup)(['balances' => [$person => '4000', $other => '-20']])->assertNoContent();
    $land = $this->postJson('/api/v1/assets', ['name' => 'Land', 'total_value' => '400000', 'share_percent' => '12.5', 'date' => '2027-01-01'])->assertCreated()->json('data.id');

    // 1,500 + 20,000 + 30,000 + 200x50 + (8x21/24 + 2.5)x8,000 + 100,000 + 2x1,000 + 4,000 - 20x50 + 50,000. The household's 5,000 is not mine.
    $net = $this->getJson('/api/v1/summary')->json('data.net_worth');
    expect($net['total'])->toBe('292500.00')->and($net['lines']['gold'])->toBe('76000.00')->and($net['lines']['assets'])->toBe('50000.00')->and($net['missing_prices'])->toBe([])
        ->and(counted())->toBe(['income' => '0.00', 'expense' => '0.00']);
    expect($this->getJson('/api/v1/wealth')->json('data.gold.lots.0'))->toMatchArray(['cost' => '60000.00', 'value' => '76000.00', 'gain' => '16000.00', 'opening' => true]);

    // Everything can be corrected, and going back to a step shows what was saved.
    ($this->setup)(['balances' => [$id('pocket') => '1000', $id('house_drawer') => null]])->assertNoContent();
    ($this->setup)(['balances' => [$id('pocket') => '-5']])->assertJsonValidationErrors("balances.{$id('pocket')}");
    $this->putJson("/api/v1/assets/$land", ['name' => 'Land', 'total_value' => '480000', 'share_percent' => '12.5', 'date' => '2027-01-02'])->assertOk();
    $balances = $this->getJson('/api/v1/setup')->json('data.balances');
    expect($balances[$id('pocket')])->toBe('1000.00')->and($balances)->not->toHaveKey($id('house_drawer'))->and(worth())->toBe('302000.00');
    ($this->setup)(['opening_date' => '2026-12-31'])->assertNoContent();
    expect(Operation::where('type', 'opening')->pluck('date')->map->format('Y-m-d')->unique()->all())->toBe(['2026-12-31']);
    ($this->setup)(['opening_date' => '2027-01-01'])->assertNoContent();

    ($this->setup)(['done' => true])->assertNoContent();
    expect(worth())->toBe('302000.00')->and(($this->reminders)('setup'))->toBe([]);
    // The first profit comes with the new year.
    $this->travelTo('2027-01-01 00:05');
    $this->artisan('schedule:run')->assertSuccessful();
    app(ProjectProfit::class)->run();
    expect(worth())->toBe('303000.00')->and(balance('profit_due'))->toBe('0.00');
});

/** Scenario 4. */
it('covers the instalment from the profit fully, then partly, then pays out', function (): void {
    $this->travelTo('2027-01-01 08:00');
    ($this->setup)(['opening_date' => '2027-01-01', 'profit_rate' => '1', 'balances' => [account('project')->id => '100000', account('drawer')->id => '5000']]);
    ($this->jamiya)();
    ($this->setup)(['done' => true]);
    $circle = Account::where('kind', 'jamiya')->sole();

    expect(balance($circle))->toBe('3000.00')->and(balance('profit_due'))->toBe('0.00')->and(counted()['income'])->toBe('1000.00')
        ->and(($this->status)())->toMatchArray(['paid' => '3000.00', 'remaining' => '0.00', 'payout_month' => '2027-02-01', 'months_left' => 7, 'payout_due' => false])
        ->and(($this->reminders)('jamiya'))->toBe([]);

    // Some of the stake is taken out, so February's profit covers 600 of 1,000.
    transfer('project', 'savings', '40000', ['date' => '2027-01-20']);
    $this->travelTo('2027-02-01 08:00');
    app(ProjectProfit::class)->run();
    expect(balance($circle))->toBe('3600.00')->and(($this->reminders)('jamiya')[0]['amount'])->toBe('400.00')->and(($this->reminders)('payout')[0]['amount'])->toBe('10000.00');
    transfer('drawer', $circle, '400', ['date' => '2027-02-02']);
    $this->travelTo('2027-02-03 08:00');
    expect(($this->reminders)('jamiya'))->toBe([]);

    $worth = worth();
    transfer($circle, 'drawer', '10000', ['date' => '2027-02-03']);
    expect(balance($circle))->toBe('-6000.00')->and(worth())->toBe($worth)->and(($this->status)())->toMatchArray(['paid' => '4000.00', 'received' => '10000.00', 'payout_due' => false]);

    // More profit than instalment: the rest waits.
    ($this->setup)(['profit_rate' => '2']);
    $this->travelTo('2027-03-05 08:00');
    app(ProjectProfit::class)->run();
    expect(balance('profit_due'))->toBe('200.00')->and(balance($circle))->toBe('-5000.00');
});

/** Scenario 5. */
it('lets a top-up earn only two months later, and makes up for missed months once', function (): void {
    $this->travelTo('2027-01-01 08:00');
    ($this->setup)(['opening_date' => '2027-01-01', 'profit_rate' => '1', 'balances' => [account('project')->id => '100000', account('drawer')->id => '90000']]);
    ($this->setup)(['done' => true]);
    transfer('drawer', 'project', '50000', ['date' => '2027-01-10']);

    $this->travelTo('2027-04-02 08:00');
    expect(app(ProjectProfit::class)->run())->toBe(3)->and(app(ProjectProfit::class)->run())->toBe(0);
    $profits = fn () => Operation::where('type', 'profit')->orderBy('date')->get()->map(fn (Operation $o): string => $o->date->format('m-d').' '.$o->payload['amount'])->all();
    expect($profits())->toBe(['01-01 1000.00', '02-01 1000.00', '03-01 1000.00', '04-01 1500.00']);

    // A profit that was deleted on purpose does not come back.
    $first = Operation::where('type', 'profit')->orderBy('date')->first();
    $this->deleteJson("/api/v1/operations/{$first->id}?version=1")->assertNoContent();
    app(ProjectProfit::class)->run();
    expect($profits())->toHaveCount(3);

    // Money taken out comes from the newest deposit.
    transfer('project', 'drawer', '60000', ['date' => '2027-04-05']);
    expect((string) app(Stake::class)->earning('2027-04-06'))->toBe('90000.00');
});

it('keeps one opening balance per account, even when a deletion is undone', function (): void {
    $pocket = account('pocket')->id;
    ($this->setup)(['balances' => [$pocket => '100']]);
    $first = Operation::sole();
    ($this->setup)(['balances' => [$pocket => null]]);
    ($this->setup)(['balances' => [$pocket => '150']]);
    $this->postJson("/api/v1/operations/{$first->id}/restore")->assertUnprocessable();
    expect(balance('pocket'))->toBe('150.00')->and($first->fresh()?->trashed())->toBeTrue();
});

it('keeps the start day settled by the first balance', function (): void {
    $this->travelTo('2026-12-23 10:00');
    ($this->setup)(['balances' => [account('pocket')->id => '100']]);
    $this->travelTo('2027-01-25 10:00');
    ($this->setup)(['balances' => [account('drawer')->id => '100']]);
    ($this->setup)(['done' => true]);
    expect(Operation::where('type', 'opening')->pluck('date')->map->format('Y-m-d')->unique()->all())->toBe(['2027-01-01']);
});

it('waits with the profit until the setup is finished', function (): void {
    $this->travelTo('2027-01-03 08:00');
    ($this->setup)(['profit_rate' => '1', 'balances' => [account('project')->id => '100000']]);
    expect(app(ProjectProfit::class)->run())->toBe(0);
    ($this->setup)(['done' => true]);
    expect(balance('profit_due'))->toBe('1000.00');
});

/** The form warns about the second case. The rules themselves are what they always were. */
it('records the opening month by itself only when the opening is on the 1st', function (string $opening, int $paidBefore, string $circle, string $due): void {
    $this->travelTo('2027-01-02 08:00');
    ($this->setup)(['opening_date' => $opening, 'profit_rate' => '1', 'balances' => [account('project')->id => '100000']])->assertNoContent();
    ($this->jamiya)(['paid_before' => $paidBefore])->assertCreated();
    ($this->setup)(['done' => true])->assertNoContent();
    expect(balance(Account::where('kind', 'jamiya')->sole()))->toBe($circle)->and(balance('profit_due'))->toBe($due);
})->with([
    'on the 1st, paid up to the month before' => ['2027-01-01', 2, '3000.00', '0.00'],
    'on the 1st, that month included' => ['2027-01-01', 3, '3000.00', '1000.00'],
    'on the 2nd, that month included' => ['2027-01-02', 3, '3000.00', '0.00'],
]);

it('starts a jam\'iya already paid out as money still owed', function (): void {
    $this->travelTo('2027-01-01 08:00');
    ($this->jamiya)(['my_turn' => 1, 'received_before' => true])->assertCreated();
    $circle = Account::where('kind', 'jamiya')->sole();
    expect(balance($circle))->toBe('-8000.00');
    $this->putJson('/api/v1/jamiyas/'.($this->status)()['id'], ['name' => 'Circle', 'instalment' => '1000', 'months' => 10, 'start_month' => '2026-11-01', 'my_turn' => 1, 'paid_before' => 3, 'received_before' => true])->assertOk();
    expect(balance($circle))->toBe('-7000.00');
    ($this->jamiya)(['my_turn' => 11])->assertJsonValidationErrors('my_turn');
});

it('exports every operation for a spreadsheet', function (): void {
    record('expense', ['on' => 'pocket', 'amount' => '12.5', 'description' => '=1+1', 'note' => 'سطر, تاني']);
    transfer('drawer', 'savings', '100');
    $csv = $this->get('/api/v1/export/operations.csv')->assertOk()->streamedContent();
    $rows = array_map(fn (string $line): array => str_getcsv($line, escape: ''), explode("\n", trim(substr($csv, 3))));
    expect(substr($csv, 0, 3))->toBe("\u{FEFF}")->and($rows)->toHaveCount(3)
        ->and($rows[1])->toBe(['2027-01-10', 'مصروف', "'=1+1", '', '', 'المحفظة', '', '12.5', 'EGP', '', '', '', 'سطر, تاني'])
        ->and($rows[2][1])->toBe('تحويل')->and($rows[2][6])->toBe('مدخرات الحساب');
});

it('lists and hands out backups, to the owner only', function (): void {
    Storage::disk('backups')->put('hesabaty/2027-01-01-02-00-00.zip', 'zip');
    Storage::disk('backups')->put('secret.zip', 'no');
    $this->getJson('/api/v1/backups')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', '2027-01-01-02-00-00.zip');
    $this->get('/api/v1/backups/2027-01-01-02-00-00.zip')->assertOk()->assertDownload();
    $this->getJson('/api/v1/backups/secret.zip')->assertNotFound();
    $this->travel(3)->days();
    expect(($this->reminders)('backup'))->toHaveCount(1);
    app('auth')->forgetGuards();
    $this->getJson('/api/v1/backups/2027-01-01-02-00-00.zip')->assertUnauthorized();
    $this->getJson('/api/v1/export/operations.csv')->assertUnauthorized();
});

it('asks for a copy of the backup elsewhere after a week without one', function (): void {
    $kinds = fn (): array => array_values(array_intersect(array_column($this->getJson('/api/v1/summary')->json('data.reminders'), 'kind'), ['backup', 'backup_none', 'backup_download']));
    // The files' own dates are the real clock's, so the copies are made to look fresh every day.
    $on = function (string $time): void {
        $this->travelTo($time);
        Storage::disk('backups')->put('hesabaty/a.zip', 'zip');
        touch(Storage::disk('backups')->path('hesabaty/a.zip'), now()->getTimestamp());
    };
    $this->travelTo('2027-01-01 20:00');
    expect($kinds())->toBe(['backup_none']);
    $on('2027-01-20 20:00');
    expect($kinds())->toBe([]);

    ($this->setup)(['done' => true])->assertNoContent();
    $on('2027-01-26 23:00');
    expect($kinds())->toBe([]);
    $on('2027-01-27 08:00');
    expect($kinds())->toBe(['backup_download']);

    // Fetching the file is not enough: it counts once the app says it arrived.
    $this->get('/api/v1/backups/a.zip')->assertOk();
    $this->getJson('/api/v1/backups')->assertJsonPath('downloaded_at', null);
    $this->postJson('/api/v1/backups/downloaded')->assertNoContent();
    $this->getJson('/api/v1/backups')->assertJsonPath('downloaded_at', now()->toAtomString());
    expect($kinds())->toBe([]);
    $on('2027-02-02 23:00');
    expect($kinds())->toBe([]);
    $on('2027-02-03 08:00');
    expect($kinds())->toBe(['backup_download']);

    app('auth')->forgetGuards();
    $this->postJson('/api/v1/backups/downloaded')->assertUnauthorized();
});

it('clears the lists as well when asked', function (): void {
    $this->mock(Backups::class)->shouldReceive('make')->andReturn(true);
    $book = book();
    $item = $this->postJson('/api/v1/fixed-items', ['name' => 'Rent', 'amount' => '10', 'person_id' => $book->person->person_id])->assertCreated()->json('data.id');
    $this->postJson('/api/v1/contributors', ['name' => 'A', 'amount' => '10'])->assertCreated();
    record('expense', ['on' => 'pocket', 'amount' => '10', 'description' => 'Rent', 'fixed_item_id' => $item]);
    Setting::write('weekly_budget', '700');

    $this->artisan('app:clear-data --lists')->expectsQuestion('Type "clear" to go on', 'clear')->assertSuccessful();
    foreach (['operations', 'people', 'contributors', 'fixed_items'] as $table) {
        expect(DB::table($table)->count())->toBe(0);
    }
    expect(Setting::read('weekly_budget'))->toBeNull()->and(Account::count())->toBe(10)->and(DB::table('categories')->count())->toBeGreaterThan(0);
});

it('clears trial data only after a backup, and keeps the lists', function (): void {
    $backups = $this->mock(Backups::class);
    $backups->shouldReceive('make')->andReturn(false, true);
    $book = book();
    record('gold_buy', ['on' => 'drawer', 'amount' => '100', 'pieces' => [['karat' => 21, 'weight' => '1']]]);
    $this->postJson('/api/v1/contributors', ['name' => 'A', 'amount' => '10'])->assertCreated();
    ($this->jamiya)();
    Setting::write('weekly_budget', '700');
    Setting::write('setup_done', true);
    Setting::write('backup_downloaded_at', '2027-01-01T10:00:00+02:00');
    $count = Operation::count();

    $this->artisan('app:clear-data')->expectsQuestion('Type "clear" to go on', 'no')->assertFailed();
    $this->artisan('app:clear-data')->expectsQuestion('Type "clear" to go on', 'clear')->assertFailed();
    expect(Operation::count())->toBe($count);

    $this->artisan('app:clear-data')->expectsQuestion('Type "clear" to go on', 'clear')->assertSuccessful();
    expect(Operation::withTrashed()->count())->toBe(0)->and(DB::table('gold_lots')->count())->toBe(0)->and(Account::count())->toBe(10)->and(worth())->toBe('0.00')
        ->and(DB::table('contributors')->count())->toBe(1)->and($book->person->person()->exists())->toBeTrue()
        ->and(Setting::read('weekly_budget'))->toBe('700')->and(Setting::read('setup_done', false))->toBeFalse()->and(Setting::read('backup_downloaded_at'))->toBeNull();
});
