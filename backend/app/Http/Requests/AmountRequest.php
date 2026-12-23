<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;

class AmountRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // The ledger's own rules say where a minus sign makes sense.
            'amount' => ['required', new DecimalString(signed: true)],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.today()->addMonth()->format('Y-m-d')],
            'note' => ['present', 'nullable', 'string', 'max:1000'],
            'version' => ['required', 'integer'],
            'accept_negative' => ['boolean'],
        ];
    }
}
