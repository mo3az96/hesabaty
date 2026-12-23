<?php

declare(strict_types=1);

use App\Domain\Ledger\Months;
use App\Domain\Reports\WorthHistory;
use App\Enums\PriceKind;
use App\Models\Category;
use App\Models\FixedItem;
use App\Models\Person;
use App\Models\Setting;
use App\Models\User;
use App\Models\WorthSnapshot;

beforeEach(function (): void {
    $this->travelTo('2027-02-20 09:00');
    $this->actingAs(User::factory()->create());
    opening('drawer', '50000');
    opening('house_week', '5000');
    $this->report = fn (string $scope = 'personal', ?int $month = null) => $this->getJson("/api/v1/reports/month?scope=$scope".($month ? "&month=$month" : ''))->assertOk()->json('data');
});

it('breaks a month down beside the one before it', function (): void {
    expect(($this->report)())->toBeNull();
    $january = app(Months::class)->start('2027-01-01');
    app(Months::class)->start('2027-02-01');
    [$food, $home] = Category::query()->where('direction', 'expense')->whereNull('system_key')->limit(2)->pluck('id')->all() + [null, null];
    $food ??= Category::create(['name' => 'Food', 'direction' => 'expense'])->id;
    $home ??= Category::create(['name' => 'Rent', 'direction' => 'expense'])->id;
    $person = Person::create(['name' => 'Person A'])->id;
    $rent = FixedItem::create(['name' => 'Rent', 'amount' => '2000', 'category_id' => $home])->id;
    $spend = fn (string $amount, string $date, array $more = []) => record('expense', ['on' => 'drawer', 'amount' => $amount, 'date' => $date, 'description' => 'x', ...$more]);

    $spend('300', '2027-01-31', ['category_id' => $food, 'description' => 'Lunch']);
    $spend('2000', '2027-02-01', ['category_id' => $home, 'fixed_item_id' => $rent, 'description' => 'Rent']);
    $spend('150.50', '2027-02-03', ['category_id' => $food, 'description' => 'Lunch', 'person_id' => $person]);
    $spend('49.50', '2027-02-04', ['category_id' => $food, 'description' => 'lunch']);
    $spend('10', '2027-02-05', ['description' => 'Something']);
    record('income', ['on' => 'drawer', 'amount' => '9000', 'date' => '2027-02-01']);
    // Moving money around is neither.
    transfer('drawer', 'pocket', '700', ['date' => '2027-02-02']);

    $report = ($this->report)();
    expect($report['totals'])->toBe(['income' => '9000.00', 'expense' => '2210.00', 'left' => '6790.00'])
        ->and($report['previous']['expense'])->toBe('300.00')
        ->and(array_map(fn ($c) => [$c['id'], $c['amount'], $c['previous']], $report['expense_categories']))->toBe([[$home, '2000.00', '0.00'], [$food, '200.00', '300.00'], [null, '10.00', '0.00']])
        ->and($report['people'])->toBe([['id' => $person, 'name' => 'Person A', 'amount' => '150.50']])
        ->and(array_map(fn ($d) => [$d['times'], $d['amount']], $report['descriptions']))->toBe([[1, '2000.00'], [2, '200.00'], [1, '10.00']])
        ->and([$report['fixed'], $report['variable']])->toBe(['2000.00', '210.00'])
        ->and(array_column($report['trend'], 'expense'))->toBe(['300.00', '2210.00'])->and($report['weeks'])->toBe([])
        ->and($report['month'])->toMatchArray(['previous' => $january->id, 'next' => null, 'end_date' => null]);

    expect(($this->report)('personal', $january->id))->toMatchArray(['previous' => null, 'fixed' => '0.00'])
        ->and(($this->report)('personal', $january->id)['month']['end_date'])->toBe('2027-01-31');
});

it('reports the household by week and category, apart from my own money', function (): void {
    app(Months::class)->start('2027-02-01');
    Setting::write('weekly_budget', '1000');
    record('house_expense', ['on' => 'house_week', 'amount' => '400', 'date' => '2027-02-09', 'description' => 'Food']);
    $report = ($this->report)('household');
    expect($report['totals']['expense'])->toBe('400.00')->and($report['weeks'][1])->toMatchArray(['spent' => '400.00', 'budget' => '1000.00'])
        ->and(($this->report)()['totals']['expense'])->toBe('0.00');
    $this->getJson('/api/v1/reports/month?scope=x')->assertJsonValidationErrors('scope');
});

it('shows at most six months in the trend', function (): void {
    foreach (range(1, 8) as $i) {
        app(Months::class)->start("2026-0$i-01");
    }
    expect(array_column(($this->report)()['trend'], 'label'))->toHaveCount(6);
});

it('stores net worth on the 1st, corrects it while the month lasts, and then leaves it alone', function (): void {
    $store = fn () => app(WorthHistory::class)->store();
    $store();
    expect(WorthSnapshot::count())->toBe(0);
    Setting::write('setup_done', true);
    $store();
    record('expense', ['on' => 'drawer', 'amount' => '100', 'date' => '2027-02-05']);
    $store();
    expect((string) WorthSnapshot::sole()->total)->toBe('50000.00');
    // Entered late.
    record('expense', ['on' => 'drawer', 'amount' => '1000', 'date' => '2027-01-30']);
    opening('usd_bank', '10');
    $store();
    expect((string) WorthSnapshot::sole()->total)->toBe('49000.00')->and(WorthSnapshot::sole()->complete)->toBeFalse();

    $this->travelTo('2027-03-01 09:00');
    record('expense', ['on' => 'drawer', 'amount' => '500', 'date' => '2027-01-29']);
    price(PriceKind::UsdEgp, '50');
    $store();
    $this->travelTo('2027-03-02 09:00');
    expect($this->getJson('/api/v1/reports/worth')->assertOk()->json('data'))->toBe([
        ['date' => '2027-02-01', 'total' => '49000.00', 'complete' => false],
        ['date' => '2027-03-01', 'total' => '48900.00', 'complete' => true],
        ['date' => '2027-03-02', 'total' => '48900.00', 'complete' => true],
    ]);
});
