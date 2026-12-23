<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PaydayRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['salary', 'contribution', 'savings', 'pocket']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'uuid' => ['required', 'uuid'],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:tomorrow'],
            'account_id' => ['required', 'integer', Rule::exists('accounts', 'id')->where('currency', 'EGP')->whereIn('kind', ['wallet', 'savings'])],
            'salary' => ['required', new DecimalString],
            'contribution' => ['nullable', new DecimalString],
            'savings' => ['nullable', new DecimalString],
            'pocket' => ['nullable', new DecimalString],
            'start_month' => ['boolean'],
            'accept_negative' => ['boolean'],
            'accept_second_salary' => ['boolean'],
        ];
    }
}
