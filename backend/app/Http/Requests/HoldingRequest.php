<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\HoldingType;
use App\Http\Requests\Concerns\CleansAmounts;
use App\Models\Holding;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Changing one may send only what changed. The type stays what it was. */
class HoldingRequest extends FormRequest
{
    use CleansAmounts;

    public const KARATS = [24, 22, 21, 18, 14];

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['quantity', 'rate']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $holding = $this->route('holding');
        $type = $holding instanceof Holding ? $holding->type : HoldingType::tryFrom((string) $this->input('type'));
        $needed = $holding instanceof Holding ? 'sometimes' : 'required';

        return [
            'type' => [$holding instanceof Holding ? 'exclude' : 'required', Rule::enum(HoldingType::class)],
            'name' => [$needed, 'required', 'string', 'max:60'],
            'quantity' => [$needed, 'required', new DecimalString(places: $type?->places() ?? 2)],
            'karat' => $type === HoldingType::Gold ? [$needed, 'required', 'integer', Rule::in(self::KARATS)] : ['exclude'],
            // The price I want instead of the automatic one: of a dollar, or of a gram of this karat.
            'rate' => in_array($type, [null, HoldingType::Amount], true) ? ['exclude'] : ['sometimes', 'required', new DecimalString(integerDigits: 9), 'not_regex:/^[0.]+$/'],
            'counts_for_zakat' => ['boolean'],
            'sort' => ['integer', 'min:0'],
        ];
    }
}
