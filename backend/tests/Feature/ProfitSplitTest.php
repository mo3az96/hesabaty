<?php

declare(strict_types=1);

use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationData;
use App\Domain\Wealth\ProjectProfit;
use App\Models\Account;
use App\Models\Category;
use App\Models\Jamiya;
use App\Models\Month;
use App\Models\Operation;
use App\Models\User;
use Illuminate\Support\Str;
use Ramsey\Uuid\Uuid;

/** A stake of 100,000 whose profit is `rate` thousands a month, set up at the start of 2027 unless said otherwise. */
beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
    $this->travelTo('2027-01-01 08:00');
    Month::create(['start_date' => '2027-01-01', 'label' => 'January']);
    $this->setup = fn (array $input) => $this->putJson('/api/v1/setup', $input)->assertNoContent();
    $this->begin = fn (string $rate) => ($this->setup)(['opening_date' => '2027-01-01', 'profit_rate' => $rate, 'balances' => [account('project')->id => '100000', account('pocket')->id => '5000']]);
    $this->share = function (string $name, string $instalment, array $more = []): Account {
        $this->postJson('/api/v1/jamiyas', ['name' => $name, 'instalment' => $instalment, 'months' => 10, 'start_month' => '2027-01-01', 'my_turn' => 4, 'fed_by_profit' => true, 'paid_before' => 0, ...$more])->assertCreated();

        return Account::where('name', $name)->sole();
    };
    $this->given = fn (string $amount, array $more = []): int => $this->postJson('/api/v1/fixed-items', ['name' => 'Fund', 'amount' => $amount, 'fed_by_profit' => true, ...$more])->assertCreated()->json('data.id');
    $this->on = function (string $day): void {
        $this->travelTo("$day 08:00");
        app(ProjectProfit::class)->run();
    };
    $this->unpaid = fn (): array => $this->getJson('/api/v1/summary')->json('data.unpaid');
    $this->due = fn (): array => collect($this->getJson('/api/v1/summary')->json('data.reminders'))->where('kind', 'jamiya')->pluck('amount', 'name')->all();
    $this->split = fn (): array => $this->getJson('/api/v1/wealth')->assertOk()->json('data.project.split');
});

it('pays three shares and a contribution that take the whole profit', function (): void {
    ($this->begin)('4');
    $category = Category::where('system_key', 'charity')->sole()->id;
    $shares = [($this->share)('A', '1000'), ($this->share)('B', '1500'), ($this->share)('C', '500')];
    $fund = ($this->given)('1000', ['category_id' => $category]);
    expect(Jamiya::where('fed_by_profit', true)->count())->toBe(3)
        // Before the setup is finished, the page tells what finishing it will do.
        ->and(array_column(($this->split)()['lines'], 'paid'))->toBe(['1000.00', '1500.00', '500.00', '1000.00'])->and(($this->split)())->toMatchArray(['left' => '0.00', 'over' => '0.00']);
    ($this->setup)(['done' => true]);

    expect(array_map(balance(...), $shares))->toBe(['1000.00', '1500.00', '500.00'])->and(balance('profit_due'))->toBe('0.00')->and(balance('pocket'))->toBe('5000.00')
        ->and(($this->due)())->toBe([])->and(($this->unpaid)())->toBe([])->and($this->getJson('/api/v1/bootstrap')->json('data.transfers'))->toBe([])
        // Only the contribution is spending. The shares are savings.
        ->and(counted())->toBe(['income' => '4000.00', 'expense' => '1000.00']);
    $paid = Operation::where('fixed_item_id', $fund)->sole();
    expect($paid->type->value)->toBe('expense')->and($paid->category_id)->toBe($category)->and($paid->payload['account_id'])->toBe(account('profit_due')->id);
});

it('keeps to the order when the profit is too small', function (): void {
    ($this->begin)('2');
    $shares = [($this->share)('A', '1000'), ($this->share)('B', '1500'), ($this->share)('C', '500')];
    $fund = ($this->given)('300');
    expect(($this->split)())->toBe([
        'lines' => [
            ['kind' => 'jamiya', 'id' => Jamiya::where('account_id', $shares[0]->id)->sole()->id, 'name' => 'A', 'needed' => '1000.00', 'paid' => '1000.00'],
            ['kind' => 'jamiya', 'id' => Jamiya::where('account_id', $shares[1]->id)->sole()->id, 'name' => 'B', 'needed' => '1500.00', 'paid' => '1000.00'],
            ['kind' => 'jamiya', 'id' => Jamiya::where('account_id', $shares[2]->id)->sole()->id, 'name' => 'C', 'needed' => '500.00', 'paid' => '0.00'],
            ['kind' => 'fixed', 'id' => $fund, 'name' => 'Fund', 'needed' => '300.00', 'paid' => '0.00'],
        ], 'left' => '0.00', 'over' => '1300.00',
    ]);
    ($this->setup)(['done' => true]);

    expect(array_map(balance(...), $shares))->toBe(['1000.00', '1000.00', '0.00'])->and(balance('profit_due'))->toBe('0.00')->and(balance('pocket'))->toBe('5000.00')
        ->and(($this->due)())->toBe(['B' => '500.00', 'C' => '500.00'])->and(($this->unpaid)())->toBe([$fund])->and(counted()['expense'])->toBe('0.00');
    // It is still mine to pay from the wallet.
    $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'expense', 'fixed_item_id' => $fund, 'description' => 'Fund', 'amount' => '300', 'account_id' => account('pocket')->id, 'date' => '2027-01-01'])->assertCreated();
    expect(($this->unpaid)())->toBe([])->and(balance('pocket'))->toBe('4700.00');
});

it('leaves a contribution alone when the profit covers only a part of it', function (): void {
    ($this->begin)('2');
    ($this->share)('A', '1500');
    $fund = ($this->given)('800');
    ($this->setup)(['done' => true]);
    expect(balance('profit_due'))->toBe('500.00')->and(($this->unpaid)())->toBe([$fund]);
});

it('pays nothing twice, run again or making up missed months', function (): void {
    ($this->begin)('3');
    [$a, $b] = [($this->share)('A', '1000'), ($this->share)('B', '1500')];
    ($this->given)('500');
    ($this->setup)(['done' => true]);
    ($this->on)('2027-01-01');
    expect(balance($a))->toBe('1000.00')->and(balance('profit_due'))->toBe('0.00');

    // The server slept through February and March; I paid one share myself meanwhile.
    transfer('pocket', $a, '1000', ['date' => '2027-02-03']);
    ($this->on)('2027-04-02');
    ($this->on)('2027-04-02');
    expect(balance($a))->toBe('4000.00')->and(balance($b))->toBe('6000.00')->and(balance('profit_due'))->toBe('1000.00')
        ->and(Operation::whereNotNull('fixed_item_id')->pluck('date')->map->format('Y-m-d')->all())->toBe(['2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01'])
        ->and(($this->due)())->toBe([]);

    // One I deleted stays deleted, and shows as unpaid again.
    $last = Operation::whereNotNull('fixed_item_id')->latest('date')->first();
    $this->deleteJson("/api/v1/operations/{$last->id}?version=1")->assertNoContent();
    ($this->on)('2027-04-03');
    expect(Operation::whereNotNull('fixed_item_id')->count())->toBe(3)->and(($this->unpaid)())->toBe([$last->fixed_item_id]);
});

it('leaves a month alone that was paid before there could be several shares', function (): void {
    ($this->begin)('3');
    [$a, $b] = [($this->share)('A', '1000'), ($this->share)('B', '1500')];
    $uuid = fn (string $what): string => Uuid::uuid5('5f0c7b0e-6f0b-4c1f-9b53-1d2a5c1f7e11', "$what:2027-01-01")->toString();
    foreach ([['uuid' => $uuid('profit'), 'type' => 'profit', 'amount' => '3000'], ['uuid' => $uuid('jamiya'), 'type' => 'profit_to_jamiya', 'amount' => '1000', 'account_id' => account('profit_due')->id, 'to_account_id' => $a->id]] as $old) {
        app(Ledger::class)->record(OperationData::from(['date' => '2027-01-01', ...$old]));
    }
    ($this->setup)(['done' => true]);
    expect(balance($a))->toBe('1000.00')->and(balance($b))->toBe('0.00')->and(balance('profit_due'))->toBe('2000.00');

    // What was missed is still due in the next month.
    ($this->on)('2027-02-01');
    expect(balance($a))->toBe('2000.00')->and(balance($b))->toBe('2000.00')->and(($this->due)())->toBe(['B' => '1000.00']);
});

it('goes on paying a share that was collected early, down to zero', function (): void {
    ($this->begin)('2');
    $share = ($this->share)('A', '1000', ['months' => 4, 'my_turn' => 2]);
    ($this->share)('B', '1000', ['months' => 4, 'my_turn' => 4]);
    ($this->setup)(['done' => true]);
    ($this->on)('2027-02-01');
    transfer($share, 'drawer', '4000', ['date' => '2027-02-02']);
    expect(balance($share))->toBe('-2000.00');
    ($this->on)('2027-03-01');
    expect(balance($share))->toBe('-1000.00');
    ($this->on)('2027-04-01');
    expect(balance($share))->toBe('0.00');
    ($this->on)('2027-05-01');
    expect(balance($share))->toBe('0.00')->and(balance('profit_due'))->toBe('2000.00')->and(counted()['expense'])->toBe('0.00');
});

it('stops a contribution after its last month', function (): void {
    ($this->begin)('1');
    $fund = ($this->given)('400', ['last_month' => '2027-02-01']);
    ($this->setup)(['done' => true]);
    ($this->on)('2027-02-01');
    expect(Operation::where('fixed_item_id', $fund)->count())->toBe(2)->and(($this->split)()['lines'])->toBe([]);
    ($this->on)('2027-03-01');
    expect(Operation::where('fixed_item_id', $fund)->count())->toBe(2)->and(($this->unpaid)())->toBe([])->and(balance('profit_due'))->toBe('2200.00');
});

it('does not record a contribution already paid by hand that month', function (): void {
    ($this->begin)('1');
    $fund = ($this->given)('400');
    ($this->setup)(['done' => true]);
    record('expense', ['on' => 'pocket', 'amount' => '400', 'description' => 'Fund', 'fixed_item_id' => $fund, 'date' => '2027-02-01']);
    ($this->on)('2027-02-01');
    expect(Operation::where('fixed_item_id', $fund)->where('date', '2027-02-01')->count())->toBe(1)->and(balance('profit_due'))->toBe('1600.00');

    // A late payday: the 1st still belongs to January, and February's is paid all the same.
    ($this->on)('2027-03-01');
    expect(Operation::where('fixed_item_id', $fund)->count())->toBe(3)->and(($this->unpaid)())->toBe([]);
    Month::create(['start_date' => '2027-03-03', 'label' => 'March']);
    $this->travelTo('2027-03-04 08:00');
    expect(($this->unpaid)())->toBe([]);
});

it('lets only these items be paid from the profit due', function (): void {
    ($this->begin)('1');
    $fund = ($this->given)('400');
    $gym = ($this->given)('100', ['name' => 'Gym', 'fed_by_profit' => false]);
    ($this->setup)(['done' => true]);
    $pay = fn (array $more) => $this->postJson('/api/v1/operations', ['uuid' => (string) Str::uuid(), 'type' => 'expense', 'description' => 'x', 'amount' => '10', 'account_id' => account('profit_due')->id, 'date' => '2027-01-01', ...$more]);
    $pay([])->assertJsonValidationErrors('account_id');
    $pay(['fixed_item_id' => $gym])->assertJsonValidationErrors('account_id');
    $pay(['type' => 'house_expense', 'fixed_item_id' => $fund])->assertJsonValidationErrors('account_id');

    // One that is recorded can be corrected, deleted and brought back, also after the mark is gone.
    $this->putJson("/api/v1/fixed-items/$fund", ['fed_by_profit' => false])->assertOk();
    $pay(['fixed_item_id' => $fund])->assertJsonValidationErrors('account_id');
    $op = Operation::where('fixed_item_id', $fund)->sole();
    $this->putJson("/api/v1/operations/{$op->id}", ['type' => 'expense', 'description' => 'Fund', 'amount' => '350', 'account_id' => account('profit_due')->id, 'date' => '2027-01-01', 'version' => 1])->assertOk();
    expect(balance('profit_due'))->toBe('650.00');
    $this->deleteJson("/api/v1/operations/{$op->id}?version=2")->assertNoContent();
    $this->postJson("/api/v1/operations/{$op->id}/restore")->assertOk();
    expect(balance('profit_due'))->toBe('650.00');
});

it('corrects what was in the project from the start without touching anything else', function (): void {
    ($this->begin)('1');
    ($this->setup)(['done' => true]);
    transfer('pocket', 'project', '1000', ['date' => '2027-01-05']);
    $this->travelTo('2027-01-10 08:00');
    $others = fn (): array => [balance('pocket'), balance('drawer'), balance('savings'), balance('profit_due'), counted()];
    $before = $others();
    ($this->setup)(['balances' => [account('project')->id => '120000']]);

    // It replaces the starting amount. The deposit stays on top of it.
    expect(balance('project'))->toBe('121000.00')->and($others())->toBe($before)->and(Operation::where('type', 'opening')->count())->toBe(2)
        ->and($this->getJson('/api/v1/wealth')->json('data.project.has_profit'))->toBeTrue();
    // January's profit was recorded on the old amount and stays; February's uses the new one.
    ($this->on)('2027-02-01');
    expect(Operation::where('type', 'profit')->orderBy('date')->get()->map(fn (Operation $o): string => $o->payload['amount'])->all())->toBe(['1000.00', '1200.00']);
});
