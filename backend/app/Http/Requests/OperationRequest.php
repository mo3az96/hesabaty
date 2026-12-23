<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Domain\Ledger\OperationData;
use App\Enums\Direction;
use App\Enums\OperationType;
use App\Http\Requests\Concerns\CleansAmounts;
use App\Rules\DecimalString;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class OperationRequest extends FormRequest
{
    use CleansAmounts;

    private const DECIMALS = ['amount', 'to_amount', 'rate', 'fee', 'actual', 'reinvested'];

    protected function prepareForValidation(): void
    {
        $this->cleanAmounts(self::DECIMALS);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $type = OperationType::tryFrom((string) $this->input('type'));
        $spending = in_array($type, [OperationType::Expense, OperationType::HouseExpense], true);
        $isAdjustment = $type === OperationType::Adjustment;
        $isDistribution = $type === OperationType::Distribution;
        $isSale = $type === OperationType::GoldSell;

        return [
            'uuid' => [Rule::requiredIf($this->isMethod('POST') && ! $this->routeIs('operations.preview')), 'uuid'],
            'type' => ['required', Rule::in($this->allowedTypes())],
            // A day ahead, for a phone whose clock is already past midnight.
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:tomorrow'],
            'amount' => [Rule::requiredIf(! $isAdjustment), 'nullable', new DecimalString(signed: $isAdjustment || $type === OperationType::WriteOff)],
            'to_amount' => ['nullable', new DecimalString],
            'rate' => ['nullable', new DecimalString(places: 6)],
            'fee' => ['nullable', new DecimalString],
            'actual' => ['nullable', new DecimalString(signed: true)],
            'account_id' => [Rule::requiredIf($type !== OperationType::HouseContribution && ! $isDistribution), 'nullable', 'integer', 'exists:accounts,id'],
            // The part of a yearly distribution that stays in the project.
            'reinvested' => [Rule::prohibitedIf(! $isDistribution), 'nullable', new DecimalString],
            'sold' => [Rule::requiredIf($isSale), Rule::prohibitedIf(! $isSale), 'array', 'max:50'],
            'sold.*.piece_id' => ['required', 'integer'],
            'sold.*.weight' => ['required', new DecimalString(places: 3, integerDigits: 7)],
            'to_account_id' => [Rule::requiredIf((bool) $type?->isTransfer()), 'nullable', 'integer', 'exists:accounts,id'],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')->where('direction', ($type === OperationType::Income ? Direction::Income : Direction::Expense)->value)],
            'person_id' => ['nullable', 'integer', 'exists:people,id'],
            'fixed_item_id' => ['nullable', 'integer', 'exists:fixed_items,id'],
            // My own share is a transfer out of my wallet, so it is not entered this way.
            'contributor_id' => [Rule::requiredIf($type === OperationType::HouseContribution), 'nullable', 'integer', Rule::exists('contributors', 'id')->where('is_me', false)],
            'description' => [Rule::requiredIf($spending && ! $this->routeIs('operations.preview')), 'nullable', 'string', 'max:200'],
            'note' => ['nullable', 'string', 'max:1000'],
            'as_loan' => ['nullable', 'boolean'],
            'accept_negative' => ['boolean'],
            'version' => [Rule::requiredIf($this->isMethod('PUT')), 'integer'],
        ];
    }

    public function operation(?string $uuid = null): OperationData
    {
        $input = $this->safe()->except(['accept_negative', 'version']);

        return OperationData::from([...$input, 'uuid' => $uuid ?? $input['uuid'] ?? '']);
    }

    /** @return list<string> */
    private function allowedTypes(): array
    {
        return array_values(array_map(fn (OperationType $t): string => $t->value, array_filter(OperationType::cases(), fn (OperationType $t): bool => $t->isTransfer()
            || in_array($t, [OperationType::Expense, OperationType::Income, OperationType::HouseExpense, OperationType::HouseContribution, OperationType::Adjustment,
                OperationType::Distribution, OperationType::GoldSell, OperationType::WriteOff], true))));
    }
}
