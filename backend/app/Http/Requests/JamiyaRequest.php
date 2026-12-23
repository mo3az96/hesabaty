<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;

class JamiyaRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['instalment', 'payout', 'months', 'my_turn', 'paid_before']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:60'],
            'instalment' => ['required', new DecimalString, 'not_regex:/^[0.]+$/'],
            'months' => ['required', 'integer', 'between:1,120'],
            'start_month' => ['required', 'date_format:Y-m-d'],
            'my_turn' => ['required', 'integer', 'min:1', 'lte:months'],
            'payout' => ['nullable', new DecimalString],
            'fed_by_profit' => ['boolean'],
            'paid_before' => ['required', 'integer', 'min:0', 'lte:months'],
            'received_before' => ['boolean'],
        ];
    }
}
