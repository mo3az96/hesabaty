<?php

declare(strict_types=1);

namespace App\Domain\Month;

use RuntimeException;

/** The month already has a salary. Allowed, but only after the user has seen it. */
final class SecondSalary extends RuntimeException
{
    /** @param list<string> $warnings */
    public function __construct(public readonly array $warnings)
    {
        parent::__construct(implode(' ', $warnings));
    }
}
