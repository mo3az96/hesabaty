<?php

declare(strict_types=1);

namespace App\Domain\Prices;

use App\Domain\Ledger\Chart;
use App\Domain\Prices\Sources\Source;
use App\Enums\PriceKind;
use App\Models\Price;
use App\Models\Setting;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * The dollar, and gold in the local market.
 *
 * Gold here is not the world price: shops ask more or less than it. I enter a shop's price now and then, the gap is
 * kept as a percentage, and every later world price is moved by it.
 */
final class Prices
{
    public const GRAMS_PER_OUNCE = '31.1034768';

    /** Beyond this a price waits for me, in case the source is wrong. */
    private const JUMP_PERCENT = 15;

    /** A local gap larger than this is a typing mistake. */
    private const LARGEST_GAP_PERCENT = 30;

    private const STALE_DAYS = 3;

    private const GAP_DAYS = 30;

    public function update(): void
    {
        $complete = true;
        if (! self::isFixed(PriceKind::UsdEgp)) {
            $quote = $this->fetch('usd');
            $complete = $quote !== null;
            if ($quote !== null) {
                $this->offer(PriceKind::UsdEgp, $quote['value'], $quote['source']);
            }
        }
        if (! self::isFixed(PriceKind::Gold24)) {
            $complete = $this->fetchSpot() && $complete;
            $this->updateGold();
        }
        if ($complete) {
            Setting::write('prices_checked_at', now()->toIso8601String());
        }
    }

    /** Twice a day. A failure is tried again at the next hourly run. */
    public function updateIfDue(): void
    {
        $last = Setting::read('prices_checked_at');
        if ($last === null || now()->subHours(11)->isAfter($last)) {
            $this->update();
        }
    }

    /** A price I decide. It stays until I go back to automatic. */
    public function fix(PriceKind $kind, BigDecimal $value): Price
    {
        Setting::write("price_fixed_{$kind->value}", true);
        $price = $this->store($kind, $value, 'manual');
        if ($kind === PriceKind::UsdEgp) {
            $this->updateGold(confirmed: true);
        }

        return $price;
    }

    public function automatic(PriceKind $kind): void
    {
        Setting::write("price_fixed_{$kind->value}", false);
        $this->update();
    }

    /** Today's price in a shop: measures the local gap. Without a world price to compare with, the next one found is used. */
    public function calibrate(BigDecimal $shop): Price
    {
        $this->fetchSpot();
        $world = $this->worldGold();
        if ($world !== null) {
            $gap = $this->gap($shop, $world);
            if ($gap->abs()->isGreaterThan(self::LARGEST_GAP_PERCENT)) {
                throw Chart::error('value', 'gold_far', ['price' => (string) Decimal::round($world, 0)]);
            }
            $this->keepGap($gap, now()->toIso8601String());
        } else {
            Setting::write('gold_gap', null);
        }
        Setting::write('price_fixed_'.PriceKind::Gold24->value, false);

        return $this->store(PriceKind::Gold24, $shop, 'shop');
    }

    public function confirm(PriceKind $kind): void
    {
        $pending = self::pending($kind);
        if ($pending === null) {
            return;
        }
        $this->store($kind, BigDecimal::of($pending['value']), $pending['source']);
        if ($kind === PriceKind::UsdEgp) {
            // The same jump, seen through gold.
            $this->updateGold(confirmed: true);
        }
    }

    public static function isFixed(PriceKind $kind): bool
    {
        return (bool) Setting::read("price_fixed_{$kind->value}", false);
    }

    /** @return array{value: string, source: string, at: string}|null a price that jumped and waits for me */
    public static function pending(PriceKind $kind): ?array
    {
        return Setting::read("price_pending_{$kind->value}");
    }

    public static function isStale(PriceKind $kind): bool
    {
        $last = self::last($kind);

        return $last !== null && ! self::isFixed($kind) && now()->subDays(self::STALE_DAYS)->isAfter($last->effective_at);
    }

    /** @return array{percent: string, at: string}|null */
    public static function localGap(): ?array
    {
        return Setting::read('gold_gap');
    }

    public static function gapIsOld(): bool
    {
        $gap = self::localGap();

        return ! self::isFixed(PriceKind::Gold24) && ($gap === null || now()->subDays(self::GAP_DAYS)->isAfter($gap['at']));
    }

    public static function last(PriceKind $kind): ?Price
    {
        return Price::query()->where('kind', $kind)->orderByDesc('effective_at')->orderByDesc('id')->first();
    }

    /** @return list<array{date: string, value: string}> the last price of each day, newest first */
    public static function history(PriceKind $kind, int $days = 60): array
    {
        $byDay = Price::query()->where('kind', $kind)->where('effective_at', '>=', today()->subDays($days))->orderBy('effective_at')->orderBy('id')->get()
            ->mapWithKeys(fn (Price $p): array => [$p->effective_at->format('Y-m-d') => (string) $p->value]);

        return array_reverse(array_map(fn (string $date, string $value): array => ['date' => $date, 'value' => $value], $byDay->keys()->all(), $byDay->values()->all()));
    }

    private function updateGold(bool $confirmed = false): void
    {
        $world = $this->worldGold();
        if ($world === null || self::isFixed(PriceKind::Gold24)) {
            return;
        }
        $gap = self::localGap();
        $last = self::last(PriceKind::Gold24);
        if ($gap === null && $last !== null && in_array($last->source, ['manual', 'shop'], true) && ! now()->subDays(self::STALE_DAYS)->isAfter($last->effective_at)) {
            // A shop price entered while there was nothing to compare it with.
            $measured = $this->gap($last->value, $world);
            if (! $measured->abs()->isGreaterThan(self::LARGEST_GAP_PERCENT)) {
                $gap = $this->keepGap($measured, $last->effective_at->toIso8601String());
            }
        }
        $value = $world->multipliedBy(BigDecimal::of($gap['percent'] ?? 0)->plus(100))->dividedBy(100, Decimal::RATE, RoundingMode::HalfUp);
        $source = Setting::read('gold_spot')['source'];
        $confirmed ? $this->store(PriceKind::Gold24, $value, $source) : $this->offer(PriceKind::Gold24, $value, $source);
    }

    private function offer(PriceKind $kind, BigDecimal $value, string $source): void
    {
        $last = self::last($kind);
        if ($last !== null && $value->minus($last->value)->abs()->multipliedBy(100)->isGreaterThan($last->value->multipliedBy(self::JUMP_PERCENT))) {
            Setting::write("price_pending_{$kind->value}", ['value' => (string) Decimal::round($value, Decimal::RATE), 'source' => $source, 'at' => now()->toIso8601String()]);

            return;
        }
        $this->store($kind, $value, $source);
    }

    private function store(PriceKind $kind, BigDecimal $value, string $source): Price
    {
        Setting::write("price_pending_{$kind->value}", null);

        return Price::query()->create(['kind' => $kind, 'value' => Decimal::round($value, Decimal::RATE), 'source' => $source, 'effective_at' => now()]);
    }

    private function fetchSpot(): bool
    {
        $quote = $this->fetch('gold');
        if ($quote !== null) {
            Setting::write('gold_spot', ['value' => (string) $quote['value'], 'source' => $quote['source'], 'at' => now()->toIso8601String()]);
        }

        return $quote !== null;
    }

    /** One gram of 24k at the world price, in pounds. */
    private function worldGold(): ?BigDecimal
    {
        $spot = Setting::read('gold_spot');
        $usd = Price::latestOf(PriceKind::UsdEgp);
        if ($spot === null || $usd === null || CarbonImmutable::parse($spot['at'])->isBefore(now()->subDays(self::STALE_DAYS))) {
            return null;
        }

        return BigDecimal::of($spot['value'])->multipliedBy($usd)->dividedBy(self::GRAMS_PER_OUNCE, 10, RoundingMode::HalfUp);
    }

    private function gap(BigDecimal $shop, BigDecimal $world): BigDecimal
    {
        return $shop->minus($world)->multipliedBy(100)->dividedBy($world, 4, RoundingMode::HalfUp);
    }

    /** @return array{percent: string, at: string} */
    private function keepGap(BigDecimal $percent, string $at): array
    {
        $gap = ['percent' => (string) $percent, 'at' => $at];
        Setting::write('gold_gap', $gap);

        return $gap;
    }

    /** @return array{value: BigDecimal, source: string}|null */
    private function fetch(string $what): ?array
    {
        foreach (config("prices.$what") as $class) {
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
