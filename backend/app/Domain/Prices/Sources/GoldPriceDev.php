<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use App\Domain\Prices\Prices;
use Brick\Math\BigDecimal;

/** Free without a key, 15 minutes late. Its terms ask for a visible link. */
final class GoldPriceDev extends JsonSource
{
    public function name(): string
    {
        return 'goldprice.dev';
    }

    public function fetch(): BigDecimal
    {
        $json = $this->get('https://api.goldprice.dev/v1/carat');

        return $this->price($json['price_gram_24k'] ?? null, $json['timestamp'] ?? null)->multipliedBy(Prices::GRAMS_PER_OUNCE);
    }
}
