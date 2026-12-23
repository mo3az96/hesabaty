<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use Brick\Math\BigDecimal;

/** Free without a key, updated daily. Its terms ask for a visible link. */
final class ExchangeRateApi extends JsonSource
{
    public function name(): string
    {
        return 'exchangerate-api.com';
    }

    public function fetch(): BigDecimal
    {
        $json = $this->get('https://open.er-api.com/v6/latest/USD');

        return $this->price($json['rates']['EGP'] ?? null, $json['time_last_update_unix'] ?? null);
    }
}
