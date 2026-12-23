<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use Brick\Math\BigDecimal;

/** Free without a key, live. */
final class GoldApi extends JsonSource
{
    public function name(): string
    {
        return 'gold-api.com';
    }

    public function fetch(): BigDecimal
    {
        $json = $this->get('https://api.gold-api.com/price/XAU');

        return $this->price($json['price'] ?? null, $json['updatedAt'] ?? null);
    }
}
