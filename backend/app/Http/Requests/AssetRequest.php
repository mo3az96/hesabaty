<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;

class AssetRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['total_value', 'share_percent']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:60'],
            'total_value' => ['required', new DecimalString],
            'share_percent' => ['required', new DecimalString(places: 3, integerDigits: 3), function (string $attribute, mixed $value, callable $fail): void {
                if (is_numeric($value) && (bccomp($value, '100', 3) > 0 || bccomp($value, '0', 3) <= 0)) {
                    $fail('validation.percent')->translate();
                }
            }],
            'date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.today()->addMonth()->format('Y-m-d')],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
