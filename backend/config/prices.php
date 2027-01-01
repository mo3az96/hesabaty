<?php

declare(strict_types=1);

use App\Domain\Prices\Sources\CurrencyApi;
use App\Domain\Prices\Sources\ExchangeRateApi;
use App\Domain\Prices\Sources\GoldApi;
use App\Domain\Prices\Sources\GoldPriceDev;

// Tried in this order until one answers.
return [
    // Pounds for one dollar.
    'dollar' => [ExchangeRateApi::class, CurrencyApi::class],
    // Dollars for one ounce of pure gold.
    'gold' => [GoldApi::class, GoldPriceDev::class],
];
