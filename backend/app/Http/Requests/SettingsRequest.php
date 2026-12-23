<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;

class SettingsRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['weekly_budget', 'zakat_nisab_grams', 'zakat_rate']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'weekly_budget' => ['sometimes', 'nullable', new DecimalString],
            // Emptied, they go back to the usual 85 grams and 2.5%.
            'zakat_nisab_grams' => ['sometimes', 'nullable', new DecimalString(places: 3, integerDigits: 4), 'not_regex:/^[0.]+$/'],
            'zakat_rate' => ['sometimes', 'nullable', new DecimalString(places: 4, integerDigits: 2), 'not_regex:/^[0.]+$/'],
        ];
    }
}
