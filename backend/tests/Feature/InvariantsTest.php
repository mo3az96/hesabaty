<?php

declare(strict_types=1);

use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationData;
use App\Enums\Scope;
use App\Models\GoldPiece;
use App\Models\Movement;
use App\Models\Operation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

beforeEach(function (): void {
    $this->book = book();
    $this->worth = worth();
    $this->counted = counted();
});

/** Every operation the accounting table marks as "nothing". */
dataset('moves', [
    'between wallets' => [fn ($b) => transfer('drawer', 'pocket', '500'), 'transfer'],
    'to savings' => [fn ($b) => transfer('drawer', 'savings', '500'), 'transfer'],
    'dollar wallets' => [fn ($b) => transfer('usd_bank', 'usd_drawer', '50'), 'transfer'],
    'lend' => [fn ($b) => transfer('drawer', $b->person, '3000'), 'person_out'],
    'get repaid' => [fn ($b) => transfer($b->person, 'drawer', '3000'), 'person_in'],
    'borrow' => [fn ($b) => transfer($b->other, 'pocket', '3000'), 'person_in'],
    'one person settles with another' => [fn ($b) => transfer($b->person, $b->other, '300'), 'transfer'],
    'instalment' => [fn ($b) => transfer('drawer', $b->jamiya, '1500'), 'jamiya_instalment'],
    'payout beyond what was saved' => [fn ($b) => transfer($b->jamiya, 'savings', '18000'), 'jamiya_payout'],
    'profit into the jamiya' => [fn ($b) => transfer('profit_due', $b->jamiya, '2000'), 'profit_to_jamiya'],
    'profit as cash' => [fn ($b) => transfer('profit_due', 'drawer', '2000'), 'profit_received'],
    'stake top-up' => [fn ($b) => transfer('drawer', 'project', '5000'), 'project_deposit'],
    'stake withdrawal' => [fn ($b) => transfer('project', 'drawer', '5000'), 'project_withdrawal'],
    'lend to the fund' => [fn ($b) => transfer('pocket', 'house_drawer', '400', ['as_loan' => true]), 'fund_loan'],
    'borrow from the fund' => [fn ($b) => transfer('house_drawer', 'pocket', '400'), 'fund_loan'],
    'start a household week' => [fn ($b) => transfer('house_drawer', 'house_week', '3000'), 'house_move'],
]);

it('leaves net worth and the monthly totals alone when money only changes place', function (Closure $move, string $type): void {
    expect($move($this->book)->type->value)->toBe($type)
        ->and(worth())->toBe($this->worth)
        ->and(counted())->toBe($this->counted)
        ->and(counted(Scope::Household))->toBe(['income' => '0.00', 'expense' => '0.00']);
})->with('moves');

it('changes net worth in a dollar trade only by the gap between the price paid and the valuation', function (): void {
    // 100 dollars bought at 51 and valued at 50.
    $trade = transfer('drawer', 'usd_bank', '5100', ['to_amount' => '100']);
    expect($trade->type->value)->toBe('exchange')->and($trade->payload['rate'])->toBe('51.000000')
        ->and(bcsub(worth(), $this->worth, 2))->toBe('-100.00')->and(counted())->toBe($this->counted);

    // Sold at the valuation: no further change.
    transfer('usd_bank', 'drawer', '40', ['rate' => '50']);
    expect(bcsub(worth(), $this->worth, 2))->toBe('-100.00')->and(balance('usd_bank'))->toBe('560.00')->and(balance('drawer'))->toBe('36900.00');
});

it('changes net worth in a gold trade only by the gap between the price paid and the valuation', function (): void {
    // 8 g of 21k is 7 g fine, worth 42,000.
    record('gold_buy', ['on' => 'drawer', 'amount' => '43000', 'pieces' => [['karat' => 21, 'weight' => '8']]]);
    expect(bcsub(worth(), $this->worth, 2))->toBe('-1000.00')->and(counted())->toBe($this->counted);

    // Half of it sold for 500 more than its valuation.
    record('gold_sell', ['on' => 'drawer', 'amount' => '21500', 'sold' => [['piece_id' => GoldPiece::sole()->id, 'weight' => '4']]]);
    expect(bcsub(worth(), $this->worth, 2))->toBe('-500.00')->and(counted())->toBe($this->counted);
});

it('keeps the household fund out of net worth, except what I put in', function (): void {
    record('house_expense', ['on' => 'house_week', 'amount' => '250']);
    record('house_expense', ['on' => 'house_drawer', 'amount' => '100']);
    record('house_contribution', ['amount' => '4000']);
    record('adjustment', ['on' => 'house_week', 'actual' => '400']);
    expect(worth())->toBe($this->worth)->and(counted())->toBe($this->counted)
        ->and(counted(Scope::Household))->toBe(['income' => '4000.00', 'expense' => '400.00']);

    transfer('drawer', 'house_drawer', '3000', ['as_loan' => false]);
    expect(bcsub(worth(), $this->worth, 2))->toBe('-3000.00')
        ->and(counted()['expense'])->toBe('3000.00')->and(counted(Scope::Household)['income'])->toBe('7000.00');
});

it('treats a household item paid from my pocket as a loan to the fund', function (): void {
    record('house_expense', ['on' => 'pocket', 'amount' => '120']);

    expect(balance('pocket'))->toBe('880.00')->and(balance('fund_loan'))->toBe('120.00')->and(balance('house_drawer'))->toBe('9000.00')
        ->and(worth())->toBe($this->worth)->and(counted())->toBe($this->counted)
        ->and(counted(Scope::Household)['expense'])->toBe('120.00');

    // The fund pays me back.
    transfer('house_drawer', 'pocket', '120');
    expect(balance('fund_loan'))->toBe('0.00')->and(worth())->toBe($this->worth);
});

it('lets a jamiya go below zero after the payout', function (): void {
    transfer($this->book->jamiya, 'drawer', '18000');

    expect(balance($this->book->jamiya))->toBe('-12000.00')->and(balance('drawer'))->toBe('58000.00')->and(worth())->toBe($this->worth);
});

it('raises only the wallet when a borrower repays 10,000', function (): void {
    transfer($this->book->person, 'drawer', '10000');

    expect(balance('drawer'))->toBe('50000.00')->and(balance($this->book->person))->toBe('0.00')->and(worth())->toBe($this->worth);
});

it('applies the same UUID once, however often it is sent', function (): void {
    $data = OperationData::from(['uuid' => (string) Str::uuid(), 'type' => 'expense', 'date' => '2027-01-10', 'account_id' => account('pocket')->id, 'amount' => '75']);
    $ids = array_map(fn (): int => app(Ledger::class)->record($data)->id, range(1, 4));

    expect(array_unique($ids))->toHaveCount(1)->and(balance('pocket'))->toBe('925.00')->and(counted()['expense'])->toBe('75.00');

    // Not even after it was deleted.
    app(Ledger::class)->delete(Operation::findOrFail($ids[0]), 1);
    app(Ledger::class)->record($data);
    expect(balance('pocket'))->toBe('1000.00');
});

it('keeps every balance equal to the sum of its movements through random edits and deletes', function (): void {
    mt_srand(7);
    $wallets = ['pocket', 'drawer', 'savings', 'house_week', 'house_drawer'];
    $expected = array_map(fn (string $key): string => balance($key), array_combine($wallets, $wallets));
    $ledger = app(Ledger::class);
    $live = [];

    $apply = function (array &$expected, array $op, int $sign): void {
        $expected[$op[0]] = bcadd($expected[$op[0]], bcmul($op[2], (string) (-1 * $sign), 2), 2);
        if ($op[1] !== null) {
            $expected[$op[1]] = bcadd($expected[$op[1]], bcmul($op[2], (string) $sign, 2), 2);
        }
    };
    $make = function () use ($wallets): array {
        $from = $wallets[mt_rand(0, 4)];
        $to = $wallets[mt_rand(0, 4)];
        $isHouse = str_starts_with($from, 'house');

        return [$from, $to === $from ? null : $to, mt_rand(1, 90000) / 100 .'', $isHouse ? 'house_expense' : 'expense'];
    };
    $input = fn (array $op): array => ['amount' => $op[2], 'account_id' => account($op[0])->id]
        + ($op[1] === null ? ['type' => $op[3]] : ['type' => 'transfer', 'to_account_id' => account($op[1])->id, 'as_loan' => true]);

    for ($i = 0; $i < 120; $i++) {
        $roll = mt_rand(0, 9);
        $op = $make();
        if ($roll < 6 || $live === []) {
            $saved = $ledger->record(OperationData::from(['uuid' => (string) Str::uuid(), 'date' => '2027-01-10', ...$input($op)]), true);
            $apply($expected, $op, 1);
            $live[$saved->id] = $op;

            continue;
        }
        $id = array_rand($live);
        $current = Operation::findOrFail($id);
        $apply($expected, $live[$id], -1);
        if ($roll < 8) {
            $ledger->change($current, OperationData::from(['uuid' => $current->uuid, 'date' => '2027-01-11', ...$input($op)]), $current->version, true);
            $apply($expected, $op, 1);
            $live[$id] = $op;
        } else {
            $ledger->delete($current, $current->version);
            unset($live[$id]);
        }
    }

    foreach ($expected as $key => $amount) {
        expect(balance($key))->toBe($amount)
            ->and(bcadd((string) Movement::where('account_id', account($key)->id)->sum('amount'), '0', 2))->toBe($amount);
    }
    expect(DB::table('movements')->whereNotIn('operation_id', Operation::query()->pluck('id'))->count())->toBe(0);
});
