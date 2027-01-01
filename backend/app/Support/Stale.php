<?php

declare(strict_types=1);

namespace App\Support;

use RuntimeException;

/** The line was changed since this copy of it was read. */
final class Stale extends RuntimeException {}
