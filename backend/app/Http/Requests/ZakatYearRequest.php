<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Domain\Zakat\Hijri;
use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A year from before the app. */
class ZakatYearRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['hijri_year', 'due', 'paid_before']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'uuid' => [Rule::requiredIf($this->isMethod('POST')), 'uuid'],
            'hijri_year' => ['required', 'integer', 'between:1400,'.Hijri::of(today()->format('Y-m-d'))['year']],
            'due' => ['required', new DecimalString],
            'paid_before' => ['required', new DecimalString],
        ];
    }

    /** @return array{uuid?: string, hijri_year: int, due: string, paid_before: string} */
    public function year(): array
    {
        return [...$this->safe()->only(['uuid', 'due', 'paid_before']), 'hijri_year' => $this->integer('hijri_year')];
    }
}
