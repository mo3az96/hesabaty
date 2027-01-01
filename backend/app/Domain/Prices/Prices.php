<?php

declare(strict_types=1);

namespace App\Domain\Prices;

use App\Domain\Prices\Sources\Source;
use App\Enums\PriceKind;
use App\Models\Price;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/** The dollar, and a gram of 24k gold at the world price. Fetched once a day, unless I typed one. */
final class Prices
{
    public const GRAMS_PER_OUNCE = '31.1034768';

    private const TYPED = 'manual';

    /** Fetches what is missing or a day old. A failure changes nothing, so the next hourly run tries again. */
    public function updateIfDue(): void
    {
        // In this order: gold is worked out with the dollar.
        foreach (PriceKind::cases() as $kind) {
            $price = Price::of($kind);
            if ($price === null || ! $price->fixed && ($price->source === self::TYPED || $price->priced_at->lessThan(now()->subHours(23)))) {
                $this->fetch($kind);
            }
        }
    }

    public function fix(PriceKind $kind, BigDecimal $value): void
    {
        $this->store($kind, $value, self::TYPED, fixed: true);
    }

    /** The typed price stays in use until a new one arrives. */
    public function automatic(PriceKind $kind): void
    {
        Price::query()->where('kind', $kind)->update(['fixed' => false]);
        $this->fetch($kind);
    }

    private function fetch(PriceKind $kind): void
    {
        $quote = $this->ask($kind);
        if ($quote === null) {
            return;
        }
        ['value' => $value, 'source' => $source] = $quote;
        if ($kind === PriceKind::Gold) {
            $dollar = Price::of(PriceKind::Dollar);
            if ($dollar === null) {
                return;
            }
            $value = $value->multipliedBy($dollar->value)->dividedBy(self::GRAMS_PER_OUNCE, Decimal::RATE, RoundingMode::HalfUp);
        }
        $this->store($kind, $value, $source, fixed: false);
    }

    private function store(PriceKind $kind, BigDecimal $value, string $source, bool $fixed): void
    {
        Price::query()->updateOrCreate(['kind' => $kind], ['value' => $value, 'source' => $source, 'fixed' => $fixed, 'priced_at' => now()]);
    }

    /** @return array{value: BigDecimal, source: string}|null */
    private function ask(PriceKind $kind): ?array
    {
        foreach (config("prices.{$kind->value}") as $class) {
            /** @var Source $source */
            $source = app($class);
            try {
                return ['value' => $source->fetch(), 'source' => $source->name()];
            } catch (RuntimeException|HttpClientException $e) {
                Log::warning("Price source failed: {$e->getMessage()}");
            }
        }

        return null;
    }
}
