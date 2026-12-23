<?php

declare(strict_types=1);

use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\Months;
use App\Domain\Ledger\NegativeBalance;
use App\Domain\Ledger\NetWorth;
use App\Domain\Ledger\StaleOperation;
use App\Domain\Ledger\Totals;
use App\Models\Category;
use App\Models\Effect;
use App\Models\GoldLot;
use App\Models\GoldPiece;
use App\Models\Month;
use App\Models\Operation;
use App\Support\ArabicText;
use Illuminate\Validation\ValidationException;

it('adds up a starting position by hand', function (): void {
    book();
    record('gold_buy', ['amount' => '30000', 'pieces' => [['karat' => 18, 'weight' => '10']]]);

    $worth = app(NetWorth::class)->at();
    expect(array_map('strval', $worth['lines']))->toBe([
        'wallets' => '41000.00', 'savings' => '20000.00', 'usd' => '30000.00', 'gold' => '45000.00',
        'project' => '200000.00', 'profit_due' => '2000.00', 'jamiya' => '6000.00', 'people' => '10000.00', 'assets' => '0.00',
    ])->and((string) $worth['total'])->toBe('354000.00')->and($worth['missing_prices'])->toBe([]);
});

it('says which price is missing instead of valuing at nothing', function (): void {
    opening('usd_bank', '100');

    expect(app(NetWorth::class)->at()['missing_prices'])->toBe(['usd_egp']);
});

it('counts spending, income and what others pay for me', function (): void {
    $b = book();
    $before = worth();
    record('expense', ['on' => 'pocket', 'amount' => '80.50', 'description' => 'قهوة']);
    record('expense', ['on' => $b->other, 'amount' => '200']);
    record('expense', ['on' => 'usd_bank', 'amount' => '10', 'rate' => '49.5']);
    record('income', ['on' => 'drawer', 'amount' => '1000']);
    record('write_off', ['on' => $b->person, 'amount' => '400']);
    record('profit', ['amount' => '2000']);
    record('distribution', ['on' => 'drawer', 'amount' => '9000', 'reinvested' => '4000']);

    expect(counted())->toBe(['income' => '12000.00', 'expense' => '1175.50'])
        ->and(balance($b->other))->toBe('-200.00')->and(balance('project'))->toBe('204000.00')->and(balance('profit_due'))->toBe('4000.00')
        // 10 dollars were counted at 49.5 and are valued at 50.
        ->and(bcsub(worth(), $before, 2))->toBe('10819.50');
});

it('records a fee as spending and the rest as a plain transfer', function (): void {
    book();
    $before = worth();
    transfer('savings', 'pocket', '1000', ['fee' => '5']);

    expect(balance('savings'))->toBe('18995.00')->and(balance('pocket'))->toBe('2000.00')->and(bcsub(worth(), $before, 2))->toBe('-5.00')
        ->and(Effect::sole()->category_id)->toBe(Category::where('system_key', 'fees')->sole()->id);
});

it('records the difference when a balance is corrected, and keeps it when edited later', function (): void {
    book();
    $fix = record('adjustment', ['on' => 'pocket', 'actual' => '940']);
    expect(balance('pocket'))->toBe('940.00')->and(counted()['expense'])->toBe('60.00');

    record('expense', ['on' => 'pocket', 'amount' => '40']);
    $ledger = app(Ledger::class);
    $ledger->change($fix, $ledger->entered($fix)->with(['note' => 'late']), 1);
    expect(balance('pocket'))->toBe('900.00');
});

it('refuses pairs that make no sense', function (string $from, string $to): void {
    $b = book();
    $side = fn (string $name) => $b->{$name} ?? $name;

    transfer($side($from), $side($to), '10', ['as_loan' => true]);
})->with([
    ['pocket', 'pocket'], ['drawer', 'profit_due'], ['house_drawer', 'person'], ['jamiya', 'house_drawer'], ['jamiya', 'project'],
    ['project', 'person'], ['fund_loan', 'pocket'], ['pocket', 'fund_loan'],
])->throws(ValidationException::class);

it('asks whether money for the household is a loan or my contribution', function (): void {
    book();
    transfer('pocket', 'house_drawer', '10');
})->throws(ValidationException::class);

it('warns before a wallet goes below zero and saves once accepted', function (): void {
    book();
    $spend = ['on' => 'pocket', 'amount' => '1500'];

    expect(fn () => record('expense', $spend, acceptNegative: false))->toThrow(NegativeBalance::class);
    expect(balance('pocket'))->toBe('1000.00')->and(Operation::where('type', 'expense')->count())->toBe(0);

    record('expense', $spend);
    expect(balance('pocket'))->toBe('-500.00');
});

it('refuses an edit or delete made on an old copy', function (): void {
    book();
    $ledger = app(Ledger::class);
    $op = record('expense', ['on' => 'pocket', 'amount' => '10']);
    $ledger->change($op, $ledger->entered($op)->with(['amount' => '20']), 1);

    expect(fn () => $ledger->change($op, $ledger->entered($op)->with(['amount' => '30']), 1))->toThrow(StaleOperation::class)
        ->and(fn () => $ledger->delete($op, 1))->toThrow(StaleOperation::class)
        ->and(balance('pocket'))->toBe('980.00');
});

it('brings a deleted operation back as it was', function (): void {
    book();
    $ledger = app(Ledger::class);
    $op = transfer('drawer', 'usd_bank', '5100', ['to_amount' => '100', 'fee' => '10']);
    $after = [worth(), balance('drawer'), counted()];
    $ledger->delete($op, 1);
    expect(balance('drawer'))->toBe('40000.00');

    $ledger->restore($op);
    expect([worth(), balance('drawer'), counted()])->toBe($after);
});

it('splits the cost of a gold lot by fine weight and sells it piece by piece without losing a piastre', function (): void {
    book();
    $buy = record('gold_buy', ['on' => 'drawer', 'amount' => '10000', 'storage_place' => 'home', 'pieces' => [
        ['karat' => 21, 'weight' => '3'], ['karat' => 18, 'weight' => '2.5'], ['karat' => 24, 'weight' => '1.111'],
    ]]);
    $pieces = GoldPiece::orderBy('id')->get();
    // Fine weights 63 + 45 + 26.664 = 134.664.
    expect($pieces->map(fn ($p) => (string) $p->cost)->all())->toBe(['4678.31', '3341.65', '1980.04']);

    $first = $pieces[0];
    foreach (['1', '1', '1'] as $gram) {
        record('gold_sell', ['on' => 'drawer', 'amount' => '2000', 'sold' => [['piece_id' => $first->id, 'weight' => $gram]]]);
    }
    expect((string) $first->sales()->sum('cost'))->toBe('4678.31')
        ->and(fn () => record('gold_sell', ['on' => 'drawer', 'amount' => '1', 'sold' => [['piece_id' => $first->id, 'weight' => '0.001']]]))->toThrow(ValidationException::class)
        // What was sold cannot be un-bought.
        ->and(fn () => app(Ledger::class)->delete($buy, 1))->toThrow(ValidationException::class)
        ->and(GoldLot::count())->toBe(1);
});

it('places operations in months by date, and moves them when a start date changes', function (): void {
    book();
    $january = Month::create(['start_date' => '2027-01-01', 'label' => 'Jan']);
    $february = Month::create(['start_date' => '2027-01-31', 'label' => 'Feb']);
    record('expense', ['on' => 'pocket', 'amount' => '10', 'date' => '2027-01-30']);
    record('expense', ['on' => 'pocket', 'amount' => '25', 'date' => '2027-01-31']);
    record('expense', ['on' => 'pocket', 'amount' => '40', 'date' => '2027-04-15']);

    $months = app(Months::class);
    $spent = fn (Month $m): string => (string) app(Totals::class)->of($m)['expense'];
    expect($months->on('2026-12-31'))->toBeNull()->and($months->on('2027-01-30')->id)->toBe($january->id)
        ->and($spent($january))->toBe('10.00')->and($spent($february))->toBe('65.00')
        ->and($months->lastDay($january))->toBe('2027-01-30')->and($months->lastDay($february))->toBeNull()
        ->and($months->expectedLastDay($february))->toBe('2027-02-27');

    $february->update(['start_date' => '2027-02-01']);
    expect($spent($january))->toBe('35.00')->and($spent($february))->toBe('40.00');
});

it('reads Arabic the way people do', function (string $a, string $b): void {
    expect(ArabicText::key($a))->toBe(ArabicText::key($b));
})->with([['قَهْوَة', 'قهوه'], ['أحمد', 'احمد'], ['مصطفى', 'مصطفي'], ['إيجار  الشقة', 'ايجار الشقه'], ['١٢٣', '123'], ['هدايا وعيديات', 'هدايا وعيديات']]);
