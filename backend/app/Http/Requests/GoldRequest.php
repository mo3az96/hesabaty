<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Domain\Ledger\OperationData;
use App\Enums\OperationType;
use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use App\Support\ArabicText;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GoldRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
        if (is_array($this->input('pieces'))) {
            $this->merge(['pieces' => array_map(fn ($p) => is_array($p) && is_string($p['weight'] ?? null) ? [...$p, 'weight' => ArabicText::digits($p['weight'])] : $p, $this->input('pieces'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'uuid' => [Rule::requiredIf($this->isMethod('POST')), 'uuid'],
            'version' => [Rule::requiredIf($this->isMethod('PUT')), 'integer'],
            'amount' => ['required', new DecimalString],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:1950-01-01', 'before_or_equal:'.today()->addMonth()->format('Y-m-d')],
            // Left out for gold I already had.
            'account_id' => ['nullable', 'integer', 'exists:accounts,id'],
            'storage_place' => ['nullable', 'string', 'max:100'],
            'note' => ['nullable', 'string', 'max:1000'],
            'pieces' => ['required', 'array', 'min:1', 'max:50'],
            'pieces.*.karat' => ['required', 'integer', 'between:1,24'],
            'pieces.*.weight' => ['required', new DecimalString(places: 3, integerDigits: 7)],
            'pieces.*.description' => ['nullable', 'string', 'max:100'],
            'accept_negative' => ['boolean'],
        ];
    }

    public function operation(?string $uuid = null): OperationData
    {
        $input = $this->safe()->except(['version', 'accept_negative']);

        return OperationData::from([...$input, 'uuid' => $uuid ?? $input['uuid'], 'type' => OperationType::GoldBuy]);
    }
}
