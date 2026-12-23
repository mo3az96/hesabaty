<?php

declare(strict_types=1);

namespace App\Domain\Prices\Sources;

use Brick\Math\BigDecimal;

/** One website that knows one price. */
interface Source
{
    public function name(): string;

    /** @throws \RuntimeException when there is no usable, recent answer */
    public function fetch(): BigDecimal;
}
