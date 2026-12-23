<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Freezing a year's zakat with an optional first payment, or paying another part of it. */
class ZakatPaymentRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $freezing = $this->routeIs('zakat.freeze');

        return [
            'uuid' => ['required', 'uuid'],
            'due' => [Rule::requiredIf($freezing), new DecimalString],
            'payment_uuid' => [Rule::requiredIf($freezing), 'uuid'],
            'amount' => [Rule::requiredIf(! $freezing), 'nullable', new DecimalString],
            'account_id' => ['required_with:amount', 'nullable', 'integer', 'exists:accounts,id'],
            'date' => ['required_with:amount', 'nullable', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:tomorrow'],
            'accept_negative' => ['boolean'],
        ];
    }

    /** @return array<string, mixed>|null */
    public function payment(): ?array
    {
        $input = $this->validated();

        return empty($input['amount']) ? null : ['uuid' => $input['payment_uuid'] ?? $input['uuid'], 'amount' => $input['amount'], 'account_id' => $input['account_id'], 'date' => $input['date']];
    }
}
