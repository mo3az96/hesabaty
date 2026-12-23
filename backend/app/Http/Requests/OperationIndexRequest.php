<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Rules\DecimalString;
use App\Support\ArabicText;
use Illuminate\Foundation\Http\FormRequest;

class OperationIndexRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        foreach (['min', 'max'] as $name) {
            if (is_string($this->input($name))) {
                $this->merge([$name => ArabicText::digits($this->input($name))]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'group' => ['nullable', 'in:expense,income,transfer,other'],
            'scope' => ['nullable', 'in:personal,household'],
            'direction' => ['nullable', 'in:income,expense'],
            'category_id' => ['nullable', 'regex:/^(none|\d+)$/'],
            'person_id' => ['nullable', 'integer'],
            'account_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'min' => ['nullable', new DecimalString],
            'max' => ['nullable', new DecimalString],
            'page' => ['integer', 'min:1'],
        ];
    }
}
