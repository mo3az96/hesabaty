<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use RuntimeException;

/** The operation changed after the user opened it. */
final class StaleOperation extends RuntimeException {}
