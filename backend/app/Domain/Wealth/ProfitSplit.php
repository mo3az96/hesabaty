<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Models\FixedItem;
use App\Models\Jamiya;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/**
 * Where a month's profit goes: first what is due for each jam'iya it feeds, then the fixed items it pays, each oldest first.
 * Both the 1st of the month and the project's page ask here, so what is shown is what will happen.
 */
final class ProfitSplit
{
    /** @return list<array{of: Jamiya|FixedItem, needed: BigDecimal, paid: BigDecimal}> */
    public function on(string $day, BigDecimal $profit): array
    {
        $lines = [];
        $left = $profit;
        foreach (Jamiya::query()->with('account')->where('fed_by_profit', true)->whereRelation('account', 'archived_at', null)->orderBy('id')->get() as $jamiya) {
            // Whatever I have paid since counts too, for a month that is made up later.
            $needed = (new JamiyaStatus($jamiya, $day, paidSince: true))->remaining;
            $paid = $needed->isLessThan($left) ? $needed : $left;
            $left = $left->minus($paid);
            $lines[] = ['of' => $jamiya, 'needed' => $needed, 'paid' => $paid];
        }
        foreach (FixedItem::query()->where('fed_by_profit', true)->whereNull('archived_at')->orderBy('id')->get() as $item) {
            $needed = $item->hasEndedBy($day) || $item->isPaidInMonthOf($day) ? Decimal::money(0) : $item->amount;
            // In full or not at all: what is not paid here I pay myself.
            $paid = $needed->isGreaterThan($left) ? Decimal::money(0) : $needed;
            $left = $left->minus($paid);
            $lines[] = ['of' => $item, 'needed' => $needed, 'paid' => $paid];
        }

        return array_values(array_filter($lines, fn (array $line): bool => $line['needed']->isPositive()));
    }

    /** @return array{lines: list<array{kind: string, id: int, name: string, needed: string, paid: string}>, left: string, over: string} */
    public function toArray(string $day, BigDecimal $profit): array
    {
        $lines = $this->on($day, $profit);
        $sum = fn (string $what): BigDecimal => array_reduce($lines, fn (BigDecimal $sum, array $line): BigDecimal => $sum->plus($line[$what]), Decimal::money(0));
        $over = $sum('needed')->minus($profit);

        return [
            'lines' => array_map(fn (array $line): array => [
                'kind' => $line['of'] instanceof Jamiya ? 'jamiya' : 'fixed', 'id' => $line['of']->id,
                'name' => $line['of'] instanceof Jamiya ? $line['of']->account->name : $line['of']->name,
                'needed' => (string) $line['needed'], 'paid' => (string) $line['paid'],
            ], $lines),
            'left' => (string) $profit->minus($sum('paid')),
            'over' => (string) ($over->isPositive() ? $over : Decimal::money(0)),
        ];
    }
}
