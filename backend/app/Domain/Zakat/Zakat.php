<?php

declare(strict_types=1);

namespace App\Domain\Zakat;

use App\Domain\Ledger\Balances;
use App\Domain\Wealth\Gold;
use App\Enums\AccountKind;
use App\Enums\PriceKind;
use App\Models\Account;
use App\Models\Asset;
use App\Models\Price;
use App\Models\Setting;
use App\Models\ZakatChoice;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/**
 * Adds up what I said counts. What counts is a scholar's question: wherever the brief left it open, the line stays out of the
 * total and the result is marked incomplete until I decide.
 */
final class Zakat
{
    /** Counted in full unless I say otherwise. Every other group waits for my decision. */
    private const COUNTED = ['cash', 'savings', 'usd', 'gold', 'debt'];

    public function __construct(private readonly Balances $balances, private readonly Gold $gold) {}

    /**
     * @return array{lines: list<array<string, mixed>>, prices: array<string, string|null>, nisab: array{grams: string, value: string|null}, rate: string,
     *     total: string, due: string|null, reaches: bool|null, undecided: int, unpriced: int}
     */
    public function now(): array
    {
        $usd = Price::latestOf(PriceKind::UsdEgp);
        $gold = Price::latestOf(PriceKind::Gold24);
        $lines = $this->lines($usd);
        $total = array_reduce($lines, fn (BigDecimal $sum, array $line): BigDecimal => $sum->plus($line['counted'] ?? 0), Decimal::money(0));
        [$grams, $rate] = [self::grams(), self::rate()];
        $nisab = $gold === null ? null : Decimal::product($grams, $gold);
        $reaches = $nisab === null ? null : $total->isGreaterThanOrEqualTo($nisab);

        return [
            'lines' => $lines,
            'prices' => ['usd_egp' => $usd?->__toString(), 'gold_24k' => $gold?->__toString()],
            'nisab' => ['grams' => (string) $grams, 'value' => $nisab?->__toString()],
            'rate' => (string) $rate,
            'total' => (string) $total,
            'due' => match ($reaches) {
                null => null,
                true => (string) Decimal::money($total->multipliedBy($rate)->dividedBy(100, 10, RoundingMode::HalfUp)),
                false => '0.00',
            },
            'reaches' => $reaches,
            'undecided' => count(array_filter($lines, fn (array $line): bool => $line['included'] === null)),
            'unpriced' => count(array_filter($lines, fn (array $line): bool => $line['value'] === null && $line['included'] !== false)),
        ];
    }

    public static function grams(): BigDecimal
    {
        return BigDecimal::of(Setting::read('zakat_nisab_grams', '85'));
    }

    public static function rate(): BigDecimal
    {
        return BigDecimal::of(Setting::read('zakat_rate', '2.5'));
    }

    /** @return list<array{key: string, group: string, name: string, value: string|null, included: bool|null, percent: string, counted: string|null, open: bool}> */
    private function lines(?BigDecimal $usd): array
    {
        $choices = ZakatChoice::query()->get()->keyBy('key');
        $lines = [];
        $add = function (string $key, string $group, string $name, ?BigDecimal $value) use (&$lines, $choices): void {
            $choice = $choices->get($key);
            $open = ! in_array($group, self::COUNTED, true);
            $included = $choice instanceof ZakatChoice ? $choice->included : ($open ? null : true);
            $percent = $choice instanceof ZakatChoice ? $choice->percent : '100.00';
            $counted = $included && $value !== null ? Decimal::money($value->multipliedBy($percent)->dividedBy(100, 10, RoundingMode::HalfUp)) : null;
            $lines[] = [
                'key' => $key, 'group' => $group, 'name' => $name, 'value' => $value?->__toString(),
                'included' => $included, 'percent' => $percent, 'counted' => $counted?->__toString(), 'open' => $open,
            ];
        };

        $balances = $this->balances->all();
        foreach (Account::query()->orderBy('sort')->orderBy('id')->get() as $account) {
            $balance = $balances[$account->id] ?? null;
            if ($balance === null || $balance->isZero() || ! $account->kind->isMine()) {
                continue;
            }
            $group = match ($account->kind) {
                AccountKind::Savings => $account->isForeign() ? 'usd' : 'savings',
                AccountKind::Project => 'project',
                AccountKind::ProfitDue => 'profit_due',
                AccountKind::Jamiya => 'jamiya',
                AccountKind::Person, AccountKind::FundLoan => $balance->isNegative() ? 'debt' : 'owed',
                default => $account->isForeign() ? 'usd' : 'cash',
            };
            // The same person can owe me one day and be owed the next; those are separate questions.
            $add(($group === 'debt' ? 'debt:' : 'account:').$account->id, $group, $account->name, match (true) {
                ! $account->isForeign() => $balance,
                $usd === null => null,
                default => Decimal::product($balance, $usd),
            });
        }
        // Lot by lot, because gold that is worn may be judged differently.
        foreach ($this->gold->all()['lots'] as $lot) {
            $pieces = array_filter($lot['pieces'], fn (array $p): bool => BigDecimal::of($p['left'])->isPositive());
            $name = implode('، ', array_map(fn (array $p): string => __('ledger.zakat.piece', [
                'name' => $p['description'] ?? __('ledger.zakat.gold'), 'weight' => rtrim(rtrim($p['left'], '0'), '.'), 'karat' => $p['karat'],
            ]), $pieces));
            $add("gold:{$lot['operation_id']}", 'gold', $name, $lot['value'] === null ? null : BigDecimal::of($lot['value']));
        }
        foreach (Asset::query()->whereNull('archived_at')->orderBy('id')->get() as $asset) {
            $value = $asset->valuationOn()?->share_value;
            if ($value !== null && ! $value->isZero()) {
                $add("asset:{$asset->id}", 'asset', $asset->name, $value);
            }
        }

        return $lines;
    }
}
