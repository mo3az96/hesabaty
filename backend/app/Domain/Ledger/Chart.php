<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\PriceKind;
use App\Models\Account;
use App\Models\Category;
use App\Models\Price;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/** The accounts, locked for the length of one save, and the look-ups the rules need. */
final class Chart
{
    /** @param Collection<int, Account> $accounts keyed by id */
    private function __construct(private readonly Collection $accounts) {}

    /** One user and a few dozen accounts: locking them all makes every save strictly one after the other. */
    public static function locked(): self
    {
        return new self(Account::query()->orderBy('id')->lockForUpdate()->get()->keyBy('id'));
    }

    public function account(?int $id, string $field = 'account_id'): Account
    {
        $account = $id === null ? null : $this->accounts->get($id);

        return $account ?? throw self::error($field, 'account_required');
    }

    public function system(string $key): Account
    {
        return $this->accounts->firstOrFail('system_key', $key);
    }

    public function category(string $key): int
    {
        return Category::query()->where('system_key', $key)->firstOrFail()->id;
    }

    public function rate(OperationData $data): BigDecimal
    {
        $rate = $data->rate ?? Price::latestOf(PriceKind::UsdEgp, $data->date) ?? Price::latestOf(PriceKind::UsdEgp);
        if ($rate === null || ! $rate->isPositive()) {
            throw self::error('rate', 'rate_required');
        }

        return Decimal::round($rate, Decimal::RATE);
    }

    /** @param array<string, string> $replace */
    public static function error(string $field, string $key, array $replace = []): ValidationException
    {
        return ValidationException::withMessages([$field => __("ledger.$key", $replace)]);
    }
}
