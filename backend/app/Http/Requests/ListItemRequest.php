<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A contributor or a fixed item: a name with a monthly amount. Updates may send only what changed. */
class ListItemRequest extends FormRequest
{
    use CleansAmounts;

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(['amount']);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $needed = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'name' => [$needed, 'filled', 'string', 'max:60'],
            'amount' => [$needed, 'filled', new DecimalString],
            'archived' => ['boolean'],
            'is_me' => ['boolean'],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')->where('direction', 'expense')],
            'person_id' => ['nullable', 'integer', 'exists:people,id'],
            'fed_by_profit' => ['boolean'],
            'last_month' => ['nullable', 'date_format:Y-m-d'],
            'account_id' => ['nullable', 'integer', Rule::exists('accounts', 'id')->whereIn('kind', ['wallet', 'savings'])],
        ];
    }

    /**
     * @param  list<string>  $columns
     * @return array<string, mixed>
     */
    public function columns(array $columns): array
    {
        $values = $this->safe()->only($columns);
        if ($this->has('archived')) {
            $values['archived_at'] = $this->boolean('archived') ? now() : null;
        }

        return $values;
    }
}
