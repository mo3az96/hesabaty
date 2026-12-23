<?php

declare(strict_types=1);

use App\Enums\Scope;
use App\Models\Category;
use App\Models\Contributor;
use App\Models\Month;
use App\Models\Operation;
use App\Models\Setting;
use App\Models\User;
use App\Support\Backups;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->travelTo('2027-01-01 10:00');
    book();
    Setting::write('setup_done', true);
    // Prices do not age here.
    Setting::write('price_fixed_usd_egp', true);
    Setting::write('price_fixed_gold_24k', true);
    // Nor do backups.
    $this->partialMock(Backups::class)->shouldReceive('all')->andReturn([['name' => 'a.zip', 'size' => 1, 'at' => '2028-01-01T00:00:00+02:00']]);
    Setting::write('backup_downloaded_at', '2028-01-01T00:00:00+02:00');
    $this->actingAs(User::factory()->create());
    $this->household = fn (string $query = '') => $this->getJson("/api/v1/household$query")->assertOk()->json('data');
    $this->startWeek = fn (string $week, string $amount, array $more = []) => $this->postJson("/api/v1/household/weeks/$week/start", ['uuid' => (string) Str::uuid(), 'amount' => $amount, ...$more]);
});

/** Scenario 2. */
it('saves a whole payday at once, or nothing of it', function (): void {
    Contributor::create(['name' => 'Me', 'amount' => '2000', 'is_me' => true]);
    $worth = worth();
    $input = ['uuid' => (string) Str::uuid(), 'date' => '2027-01-01', 'account_id' => account('drawer')->id, 'salary' => '١٢٬٠٠٠', 'contribution' => '2000', 'savings' => '4000', 'pocket' => '1000', 'start_month' => true];
    $this->getJson('/api/v1/payday')->assertJsonPath('data', ['salary' => null, 'contribution' => '2000.00', 'start_month' => true]);

    $after = collect($this->postJson('/api/v1/payday/preview', $input)->assertOk()->json('data'))->pluck('after', 'account_id');
    expect($after[account('drawer')->id])->toBe('45000.00')->and($after[account('house_drawer')->id])->toBe('11000.00')
        ->and(balance('drawer'))->toBe('40000.00')->and(Month::count())->toBe(0);

    $this->postJson('/api/v1/payday', $input)->assertNoContent();
    $this->postJson('/api/v1/payday', $input)->assertNoContent();
    expect(balance('drawer'))->toBe('45000.00')->and(balance('savings'))->toBe('24000.00')->and(balance('pocket'))->toBe('2000.00')->and(balance('house_drawer'))->toBe('11000.00')
        ->and(counted())->toBe(['income' => '12000.00', 'expense' => '2000.00'])
        ->and(bcsub(worth(), $worth, 2))->toBe('10000.00')
        ->and(Month::sole()->label)->toBe('يناير 2027');
    $this->getJson('/api/v1/payday')->assertJsonPath('data.salary', '12000.00')->assertJsonPath('data.start_month', false);
    expect(($this->household)()['contributions'][0]['received'])->toBe('2000.00');

    $count = Operation::count();
    $this->postJson('/api/v1/payday', [...$input, 'uuid' => (string) Str::uuid(), 'date' => '2027-01-02', 'savings' => '900000'])->assertStatus(409)->assertJsonPath('kind', 'negative_balance');
    expect(Operation::count())->toBe($count)->and(Month::count())->toBe(1)->and(balance('drawer'))->toBe('45000.00');
});

it('asks before a second salary in the same month', function (): void {
    $pay = fn (array $more = []) => $this->postJson('/api/v1/payday', ['uuid' => (string) Str::uuid(), 'date' => '2027-01-01', 'account_id' => account('drawer')->id, 'salary' => '12000', ...$more]);
    $first = ['uuid' => (string) Str::uuid(), 'start_month' => true];
    $pay($first)->assertNoContent();
    // The same one again is harmless: nothing to ask, nothing added.
    $pay($first)->assertNoContent();
    expect(balance('drawer'))->toBe('52000.00');

    $second = ['uuid' => (string) Str::uuid(), 'date' => '2027-01-02'];
    $pay($second)->assertStatus(409)->assertJsonPath('kind', 'second_salary')->assertJsonPath('warnings', ["\u{2066}12,000\u{2069} جنيه يوم 1 يناير 2027"]);
    // Starting the month on a day that already starts it is the same month.
    $pay(['start_month' => true])->assertStatus(409)->assertJsonPath('kind', 'second_salary');
    // Showing the balances first asks nothing.
    $this->postJson('/api/v1/payday/preview', [...$second, 'account_id' => account('drawer')->id, 'salary' => '12000'])->assertOk();
    expect(balance('drawer'))->toBe('52000.00')->and(Operation::where('type', 'income')->count())->toBe(1);

    $pay([...$second, 'accept_second_salary' => true])->assertNoContent();
    $pay($second)->assertNoContent();
    expect(balance('drawer'))->toBe('64000.00');

    // A new month has none yet. One entered by hand as an income counts as well.
    $this->travelTo('2027-01-28 10:00');
    $pay(['date' => '2027-01-28', 'start_month' => true])->assertNoContent();
    expect(Month::count())->toBe(2)->and(balance('drawer'))->toBe('76000.00');
    $this->travelTo('2027-03-01 10:00');
    Month::create(['start_date' => '2027-02-27', 'label' => 'x']);
    record('income', ['on' => 'savings', 'amount' => '500', 'date' => '2027-02-28', 'category_id' => Category::where('system_key', Category::SALARY)->sole()->id]);
    $pay(['date' => '2027-03-01'])->assertStatus(409)->assertJsonPath('warnings', ["\u{2066}500\u{2069} جنيه يوم 28 فبراير 2027"]);
    // Refused with a new month, it leaves no month behind.
    record('income', ['on' => 'savings', 'amount' => '600', 'date' => '2027-03-01', 'category_id' => Category::where('system_key', Category::SALARY)->sole()->id]);
    $pay(['date' => '2027-03-01', 'start_month' => true])->assertStatus(409)->assertJsonPath('warnings', ["\u{2066}600\u{2069} جنيه يوم 1 مارس 2027"]);
    expect(Month::count())->toBe(3);
});

/** Scenario 3. */
it('runs a household month of five weeks with a leftover and a shortfall', function (): void {
    Month::create(['start_date' => '2027-01-01', 'label' => 'x']);
    $this->putJson('/api/v1/settings', ['weekly_budget' => '2100'])->assertNoContent();
    foreach ([['Me', '2000', true], ['A', '4000', false], ['B', '3000', false]] as [$name, $amount, $me]) {
        $this->postJson('/api/v1/contributors', ['name' => $name, 'amount' => $amount, 'is_me' => $me])->assertCreated();
    }

    $house = ($this->household)();
    expect(array_column($house['weeks'], 'start'))->toBe(['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29'])
        ->and($house['weeks'][4])->toMatchArray(['end' => '2027-01-31', 'days' => 3, 'mode' => 'prorated', 'budget' => '900.00'])
        ->and($house['plan'])->toBe(['cost' => '9300.00', 'expected' => '9000.00', 'difference' => '-300.00', 'carried' => '9700.00', 'missing' => '0.00']);
    expect($this->getJson('/api/v1/summary')->json('data.reminders'))->toBe([['kind' => 'week']]);

    $this->putJson('/api/v1/household/weeks/2027-01-29', ['mode' => 'full'])->assertNoContent();
    expect(($this->household)()['plan']['difference'])->toBe('-1500.00');
    $this->putJson('/api/v1/household/weeks/2027-01-29', ['mode' => 'custom', 'amount' => '600'])->assertNoContent();
    expect(($this->household)()['plan']['difference'])->toBe('0.00')->and(balance('house_drawer'))->toBe('9000.00');

    // The 700 already in hand goes back first; then a week with 500 left, which is carried over.
    ($this->startWeek)('2027-01-01', '2100', ['return_leftover' => true])->assertNoContent();
    expect(balance('house_week'))->toBe('2100.00')->and(balance('house_drawer'))->toBe('7600.00');
    record('house_expense', ['on' => 'house_week', 'amount' => '1600', 'description' => 'x', 'date' => '2027-01-03']);

    $this->travelTo('2027-01-09 10:00');
    expect($this->getJson('/api/v1/summary')->json('data.reminders'))->toBe([['kind' => 'week']]);
    ($this->startWeek)('2027-01-08', '2100')->assertNoContent();
    record('house_expense', ['on' => 'house_week', 'amount' => '100', 'description' => 'x', 'date' => '2027-01-09']);
    $weeks = ($this->household)()['weeks'];
    expect($weeks[0])->toMatchArray(['spent' => '1600.00', 'left' => '500.00', 'started' => true, 'current' => false])
        ->and($weeks[1])->toMatchArray(['spent' => '100.00', 'left' => '2500.00', 'started' => true, 'current' => true, 'days_left' => 6])
        ->and($weeks[2])->toMatchArray(['spent' => '0.00', 'left' => null, 'started' => false]);
    expect($this->getJson('/api/v1/summary')->json('data.reminders'))->toBe([])->and(counted())->toBe(['income' => '0.00', 'expense' => '0.00']);

    // The week's list is what makes up its spending: no contribution of mine, but a correction of the cash counts.
    transfer('pocket', 'house_drawer', '50', ['as_loan' => false, 'date' => '2027-01-09']);
    record('adjustment', ['on' => 'house_week', 'amount' => '-20', 'date' => '2027-01-09']);
    $this->getJson('/api/v1/operations?scope=household&direction=expense&from=2027-01-08&to=2027-01-14')->assertJsonCount(2, 'data');
    expect(($this->household)()['weeks'][1]['spent'])->toBe('120.00');

    ($this->startWeek)('2027-01-15', '99999')->assertStatus(409);
    ($this->startWeek)('2027-01-16', '10')->assertJsonValidationErrors('week');
});

it('asks only for the part of a shortfall that the fund does not already cover', function (string $drawer, string $missing): void {
    // The book opens with 9,000 in the drawer and 700 for the week. This leaves the drawer with what the case says.
    transfer('house_drawer', 'pocket', bcsub('9000', $drawer, 2), ['as_loan' => false, 'date' => '2026-12-31']);
    Month::create(['start_date' => '2027-01-01', 'label' => 'x']);
    Setting::write('weekly_budget', '2100');
    Contributor::create(['name' => 'A', 'amount' => '8300']);

    expect(($this->household)()['plan'])->toMatchArray(['difference' => '-1000.00', 'carried' => bcadd($drawer, '700', 2), 'missing' => $missing]);
    $reminders = collect($this->getJson('/api/v1/summary')->json('data.reminders'))->where('kind', 'shortfall')->values()->all();
    expect($reminders)->toBe($missing === '0.00' ? [] : [['kind' => 'shortfall', 'amount' => $missing]])
        // It only tells: nothing was moved.
        ->and(balance('house_drawer'))->toBe($drawer)->and(balance('house_week'))->toBe('700.00');
})->with([
    'covered exactly' => ['300.00', '0.00'],
    'covered in part' => ['-300.00', '600.00'],
    'a fund below zero' => ['-5000.00', '1000.00'],
]);

it('takes contributions in parts and keeps them out of my own totals', function (): void {
    Month::create(['start_date' => '2027-01-01', 'label' => 'x']);
    $other = Contributor::create(['name' => 'A', 'amount' => '4000']);
    $me = Contributor::create(['name' => 'Me', 'amount' => '2000', 'is_me' => true]);
    $pay = fn (int $who, string $amount) => $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'house_contribution', 'contributor_id' => $who, 'amount' => $amount, 'date' => '2027-01-01']);
    $op = $pay($other->id, '1500')->assertCreated()->json('data');
    $pay($other->id, '500')->assertCreated();
    $pay($me->id, '500')->assertJsonValidationErrors('contributor_id');

    expect(($this->household)()['contributions'])->toBe([
        ['id' => $me->id, 'name' => 'Me', 'is_me' => true, 'amount' => '2000.00', 'received' => '0.00'],
        ['id' => $other->id, 'name' => 'A', 'is_me' => false, 'amount' => '4000.00', 'received' => '2000.00'],
    ])->and(balance('house_drawer'))->toBe('11000.00')->and(counted()['income'])->toBe('0.00')->and(counted(Scope::Household)['income'])->toBe('2000.00');

    // Correcting the amount keeps whose it was.
    $this->putJson("/api/v1/operations/{$op['id']}/amount", ['amount' => '1000', 'date' => '2027-01-01', 'note' => null, 'version' => 1])->assertOk()->assertJsonPath('data.contributor_id', $other->id);
    expect(($this->household)()['contributions'][1]['received'])->toBe('1500.00');
});

it('lists fixed items as unpaid every month until each is confirmed', function (): void {
    Month::create(['start_date' => '2027-01-01', 'label' => 'x']);
    $item = $this->postJson('/api/v1/fixed-items', ['name' => 'Gym', 'amount' => '300', 'account_id' => account('pocket')->id])->assertCreated()->json('data.id');
    $unpaid = fn () => $this->getJson('/api/v1/summary')->json('data.unpaid');
    expect($unpaid())->toBe([$item]);

    $op = $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'expense', 'fixed_item_id' => $item, 'description' => 'Gym', 'amount' => '320', 'account_id' => account('pocket')->id, 'date' => '2027-01-01'])->assertCreated()->json('data');
    expect($unpaid())->toBe([]);
    // Editing it on the ordinary form does not know about the link, and keeps it.
    $this->putJson("/api/v1/operations/{$op['id']}", ['type' => 'expense', 'description' => 'Gym', 'amount' => '310', 'account_id' => account('pocket')->id, 'date' => '2027-01-01', 'version' => 1])->assertOk();
    expect($unpaid())->toBe([]);

    $this->travelTo('2027-02-03 10:00');
    Month::create(['start_date' => '2027-02-02', 'label' => 'y']);
    expect($unpaid())->toBe([$item]);
    $this->putJson("/api/v1/fixed-items/$item", ['archived' => true])->assertOk();
    expect($unpaid())->toBe([]);
});

it('asks for the salary when the calendar month turns, and lets a start date move', function (): void {
    $kinds = fn () => array_column($this->getJson('/api/v1/summary')->json('data.reminders'), 'kind');
    expect($kinds())->toBe(['payday']);
    $month = $this->postJson('/api/v1/months', ['start_date' => '2027-01-01'])->assertCreated()->json('data.id');
    expect($kinds())->toBe([]);

    $this->travelTo('2027-01-30 10:00');
    expect($kinds())->toBe([]);
    $this->travelTo('2027-02-01 10:00');
    // A week before Ramadan, too.
    expect($kinds())->toBe(['payday', 'zakat']);
    // Late: the days until payday still belong to the open month.
    $this->travelTo('2027-02-04 10:00');
    expect(($this->household)()['weeks'][4])->toMatchArray(['start' => '2027-01-29', 'end' => '2027-02-04', 'current' => true]);

    $next = $this->postJson('/api/v1/months', ['start_date' => '2027-01-28'])->json('data');
    expect($next['label'])->toBe('فبراير 2027')->and($kinds())->toBe(['zakat']);
    $this->putJson("/api/v1/months/{$next['id']}", ['start_date' => '2027-01-01'])->assertJsonValidationErrors('start_date');
    $this->putJson("/api/v1/months/{$next['id']}", ['start_date' => '2027-02-02'])->assertOk();
    expect(($this->household)("?month=$month")['weeks'][4]['end'])->toBe('2027-02-01');
    $this->deleteJson("/api/v1/months/{$next['id']}")->assertNoContent();
});

it('keeps the week budget empty until it is chosen', function (): void {
    expect(Setting::read('weekly_budget'))->toBeNull()->and(($this->household)()['plan'])->toBeNull();
});
