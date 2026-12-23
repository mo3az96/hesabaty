<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use Brick\Math\BigDecimal;

/** github.com/fawazahmed0/exchange-api: public domain, updated daily. */
final class CurrencyApi extends JsonSource
{
    public function name(): string
    {
        return 'currency-api';
    }

    public function fetch(): BigDecimal
    {
        $json = $this->get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json');

        return $this->price($json['usd']['egp'] ?? null, $json['date'] ?? null);
    }
}
