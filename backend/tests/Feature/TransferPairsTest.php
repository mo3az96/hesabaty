<?php

declare(strict_types=1);

use App\Domain\Ledger\Ledger;

/** End-to-end scenario 8: every allowed pair of account kinds, both ways in the books. */
it('moves money between every allowed pair of kinds and back out again', function (string $from, string $to, ?bool $loan, string $worthChange): void {
    $b = book();
    $side = fn (string $name) => $b->{$name} ?? $name;
    [$a, $z] = [$side($from), $side($to)];
    $before = [balance($a), balance($z), balance('fund_loan'), worth()];
    $foreign = [str_starts_with($from, 'usd'), str_starts_with($to, 'usd')];
    // 100 leaves; across currencies at 50 to the dollar.
    $arrives = $foreign[0] === $foreign[1] ? '100' : ($foreign[0] ? '5000' : '2');
    $scale = $foreign[0] ? '5000' : '100';

    $op = transfer($a, $z, '100', ['as_loan' => $loan, 'rate' => '50']);

    expect(balance($a))->toBe(bcsub($before[0], '100', 2))->and(balance($z))->toBe(bcadd($before[1], $arrives, 2))
        ->and(bcsub(worth(), $before[3], 2))->toBe(bcmul($worthChange, $scale, 2));
    $isHouse = [str_starts_with($from, 'house'), str_starts_with($to, 'house')];
    $loanMoves = $op->type->value === 'fund_loan' ? ($isHouse[0] ? '-100' : $arrives) : '0';
    expect(bcsub(balance('fund_loan'), $before[2], 2))->toBe(bcadd($loanMoves, '0', 2));

    app(Ledger::class)->delete($op, 1);
    expect([balance($a), balance($z), balance('fund_loan'), worth()])->toBe($before);
})->with(function (): Generator {
    $wallets = ['pocket', 'savings', 'usd_bank'];
    foreach ($wallets as $from) {
        foreach (['drawer', 'usd_drawer', 'person', 'jamiya', 'project'] as $to) {
            yield "$from to $to" => [$from, $to, null, '0'];
        }
        yield "$from lends to the fund" => [$from, 'house_drawer', true, '0'];
        yield "$from contributes" => [$from, 'house_week', false, '-1'];
    }
    foreach (['person', 'jamiya', 'project', 'profit_due', 'house_drawer'] as $from) {
        foreach ($from === 'house_drawer' ? ['drawer', 'savings'] : ['drawer', 'savings', 'usd_drawer'] as $to) {
            yield "$from to $to" => [$from, $to, null, '0'];
        }
    }
    yield 'person to person' => ['person', 'other', null, '0'];
    yield 'person pays the jamiya' => ['person', 'jamiya', null, '0'];
    yield 'profit to jamiya' => ['profit_due', 'jamiya', null, '0'];
    yield 'profit to project' => ['profit_due', 'project', null, '0'];
    yield 'profit to person' => ['profit_due', 'person', null, '0'];
    yield 'house to house' => ['house_drawer', 'house_week', null, '0'];
});

it('takes a loan from the fund and returns it', function (): void {
    book();
    $worth = worth();
    transfer('house_drawer', 'pocket', '600');
    expect(balance('fund_loan'))->toBe('-600.00')->and(worth())->toBe($worth);
    transfer('pocket', 'house_drawer', '600', ['as_loan' => true]);
    expect(balance('fund_loan'))->toBe('0.00')->and(balance('house_drawer'))->toBe('9000.00')->and(worth())->toBe($worth);
});
