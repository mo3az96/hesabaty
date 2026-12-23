<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

abstract class JsonSource implements Source
{
    /** Markets close for a weekend; anything older than this means the website stopped updating. */
    private const MAX_AGE_DAYS = 4;

    /** @return array<mixed> */
    protected function get(string $url): array
    {
        $response = Http::timeout(8)->connectTimeout(5)->acceptJson()->get($url);
        $json = $response->successful() ? $response->json() : null;

        return is_array($json) ? $json : throw new RuntimeException("{$this->name()}: status {$response->status()}.");
    }

    /** A price as an exact decimal. JSON numbers arrive as floats; their shortest text is the number that was sent. */
    protected function price(mixed $value, mixed $at): BigDecimal
    {
        try {
            $price = BigDecimal::of(is_string($value) ? $value : (string) json_encode($value));
            $time = is_int($at) ? CarbonImmutable::createFromTimestamp($at) : CarbonImmutable::parse((string) $at);
        } catch (Throwable $e) {
            throw new RuntimeException("{$this->name()}: unexpected answer.", previous: $e);
        }
        if (! $price->isPositive() || $at === null || $time->isBefore(now()->subDays(self::MAX_AGE_DAYS))) {
            throw new RuntimeException("{$this->name()}: no recent price.");
        }

        return $price;
    }
}
