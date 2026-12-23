<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A decimal sent as a string, so it never passes through a float. */
final readonly class DecimalString implements ValidationRule
{
    public function __construct(private int $places = 2, private int $integerDigits = 12, private bool $signed = false) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $pattern = sprintf('/^%s\d{1,%d}(\.\d{1,%d})?$/D', $this->signed ? '-?' : '', $this->integerDigits, $this->places);
        if (! is_string($value) || preg_match($pattern, $value) !== 1) {
            $fail('validation.decimal_string')->translate();
        }
    }
}
