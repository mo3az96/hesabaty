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
        $this->cleanAmounts(['weekly_budget']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['weekly_budget' => ['sometimes', 'nullable', new DecimalString]];
    }
}
