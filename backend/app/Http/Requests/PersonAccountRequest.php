<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PersonAccountRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $new = $this->isMethod('POST');

        return [
            'name' => ['required', 'string', 'max:50'],
            'is_loan' => ['required', 'boolean'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'uuid' => [Rule::requiredIf($new), 'uuid'],
            'currency' => [Rule::requiredIf($new), 'in:EGP,USD'],
            // How it starts. A loan is nothing without an amount.
            'amount' => [Rule::requiredIf($new && $this->boolean('is_loan')), 'nullable', new DecimalString],
            'i_owe' => ['boolean'],
            // Left out when it goes back to before the app.
            'account_id' => ['nullable', 'integer', 'exists:accounts,id'],
            'date' => [Rule::requiredIf($new), 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:tomorrow'],
            'accept_negative' => ['boolean'],
        ];
    }
}
