<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;

class WeekRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['amount' => [in_array($this->input('mode'), ['full', 'prorated'], true) ? 'nullable' : 'required', new DecimalString]];
    }
}
