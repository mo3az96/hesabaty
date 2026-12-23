<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use RuntimeException;

/** Allowed, but only after the user has seen it. */
final class NegativeBalance extends RuntimeException
{
    /** @param list<string> $warnings */
    public function __construct(public readonly array $warnings)
    {
        parent::__construct(implode(' ', $warnings));
    }
}
