<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Models\Movement;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/** Balances are always the sum of the movements. Nothing else in the app holds one. */
final class Balances
{
    public function of(int $accountId, ?string $on = null): BigDecimal
    {
        return $this->all($on)[$accountId] ?? BigDecimal::zero()->toScale(Decimal::MONEY);
    }

    /** @return array<int, BigDecimal> by account id; an account without movements is absent */
    public function all(?string $on = null): array
    {
        return Movement::query()->toBase()
            ->when($on, fn ($query) => $query->where('date', '<=', $on))
            ->groupBy('account_id')
            ->selectRaw('account_id, SUM(amount) AS balance')
            ->pluck('balance', 'account_id')
            ->map(fn ($sum): BigDecimal => Decimal::money((string) $sum))
            ->all();
    }
}
