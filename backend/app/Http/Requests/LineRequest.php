<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\Ledger;
use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LineRequest extends FormRequest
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
            'uuid' => [$this->isMethod('post') ? 'required' : 'exclude', 'uuid'],
            'version' => [$this->isMethod('post') ? 'exclude' : 'required', 'integer'],
            'ledger' => ['required', Rule::enum(Ledger::class)],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:2099-12-31'],
            'description' => ['required', 'string', 'max:120'],
            // Minus went out, plus came in.
            'amount' => ['required', new DecimalString(signed: true), 'not_regex:/^-?[0.]+$/'],
            'is_drawer' => ['boolean'],
            'person_id' => ['nullable', 'integer', Rule::exists('people', 'id')],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'amount.required' => __('validation.no_amount'), 'amount.not_regex' => __('validation.no_amount'),
            'description.required' => __('validation.no_description'),
        ];
    }
}
