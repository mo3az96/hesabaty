<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use RuntimeException;

/** Allowed, but only after the user has seen it. */
final class NegativeBalance extends RuntimeException
{
    /**
     * @param  list<string>  $warnings
     * @param  list<array{account_id: int, amount: string}>  $short  how much is missing, and where
     */
    public function __construct(public readonly array $warnings, public readonly array $short = [])
    {
        parent::__construct(implode(' ', $warnings));
    }
}
