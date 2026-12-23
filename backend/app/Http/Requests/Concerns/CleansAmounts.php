<?php

declare(strict_types=1);

namespace App\Http\Requests\Concerns;

use App\Support\ArabicText;
use Illuminate\Http\Request;

/** @mixin Request */
trait CleansAmounts
{
    /**
     * Arabic digits and separators are fine to type; an empty box is no amount.
     *
     * @param  list<string>  $names
     */
    private function cleanAmounts(array $names): void
    {
        foreach ($names as $name) {
            $value = $this->input($name);
            if (is_string($value)) {
                $value = str_replace([',', ' '], '', ArabicText::digits($value));
                $this->merge([$name => $value === '' ? null : $value]);
            }
        }
    }
}
