<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use App\Support\ArabicText;
use Illuminate\Foundation\Http\FormRequest;

class SetupRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['profit_rate']);
        if (is_array($this->input('balances'))) {
            $this->merge(['balances' => array_map(fn ($v) => is_string($v) ? (str_replace([',', ' '], '', ArabicText::digits($v)) ?: null) : $v, $this->input('balances'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'opening_date' => ['date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.today()->addMonth()->format('Y-m-d')],
            'profit_rate' => ['sometimes', 'nullable', new DecimalString(places: 4, integerDigits: 2)],
            'balances' => ['array'],
            'balances.*' => ['nullable', new DecimalString(signed: true)],
            'done' => ['boolean'],
        ];
    }
}
