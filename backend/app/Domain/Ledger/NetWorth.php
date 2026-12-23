<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\AccountKind;
use App\Enums\PriceKind;
use App\Models\Account;
use App\Models\Asset;
use App\Models\GoldPiece;
use App\Models\Price;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** Everything that is mine, in EGP. The household fund never counts; a loan between it and me does. */
final class NetWorth
{
    public const LINES = ['wallets', 'savings', 'usd', 'gold', 'project', 'profit_due', 'jamiya', 'people', 'assets'];

    public function __construct(private readonly Balances $balances) {}

    /** @return array{total: BigDecimal, lines: array<string, BigDecimal>, missing_prices: list<string>} */
    public function at(?string $on = null): array
    {
        $usd = Price::latestOf(PriceKind::UsdEgp, $on);
        $gold = Price::latestOf(PriceKind::Gold24, $on);
        $lines = array_fill_keys(self::LINES, BigDecimal::zero()->toScale(Decimal::MONEY));
        $missing = [];

        $balances = $this->balances->all($on);
        foreach (Account::query()->get() as $account) {
            $balance = $balances[$account->id] ?? null;
            if ($balance === null || $balance->isZero() || ! $account->kind->isMine()) {
                continue;
            }
            if ($account->isForeign()) {
                if ($usd === null) {
                    $missing[PriceKind::UsdEgp->value] = true;

                    continue;
                }
                $balance = Decimal::product($balance, $usd);
            }
            $line = match ($account->kind) {
                AccountKind::Savings => 'savings',
                AccountKind::Project => 'project',
                AccountKind::ProfitDue => 'profit_due',
                AccountKind::Jamiya => 'jamiya',
                AccountKind::Person, AccountKind::FundLoan => 'people',
                default => $account->isForeign() ? 'usd' : 'wallets',
            };
            $lines[$line] = $lines[$line]->plus($balance);
        }

        $fine = $this->fineGold($on);
        if (! $fine->isZero()) {
            if ($gold === null) {
                $missing[PriceKind::Gold24->value] = true;
            } else {
                $lines['gold'] = Decimal::money($fine->multipliedBy($gold)->dividedBy(24, 10, RoundingMode::HalfUp));
            }
        }
        foreach (Asset::query()->whereNull('archived_at')->get() as $asset) {
            $lines['assets'] = $lines['assets']->plus($asset->valuationOn($on)->share_value ?? 0);
        }
        $total = array_reduce($lines, fn (BigDecimal $sum, BigDecimal $line): BigDecimal => $sum->plus($line), BigDecimal::zero());

        return ['total' => Decimal::money($total), 'lines' => $lines, 'missing_prices' => array_keys($missing)];
    }

    /** Weight times karat of what is still held; divided by 24 it is the weight in pure gold. */
    private function fineGold(?string $on): BigDecimal
    {
        $pieces = GoldPiece::query()
            ->with(['sales' => fn ($query) => $on ? $query->where('date', '<=', $on) : $query])
            ->when($on, fn ($query) => $query->whereIn('gold_lot_id', fn ($lots) => $lots->select('id')->from('gold_lots')->where('date', '<=', $on)))
            ->get();

        return $pieces->reduce(fn (BigDecimal $sum, GoldPiece $piece): BigDecimal => $sum->plus(GoldRules::weightLeft($piece)->multipliedBy($piece->karat)), BigDecimal::zero());
    }
}
