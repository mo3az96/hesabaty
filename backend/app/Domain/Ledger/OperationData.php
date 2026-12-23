<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType;
use Brick\Math\BigDecimal;
use InvalidArgumentException;

/** What the user entered, before the rules turn it into movements. Kept on the operation so it can be rebuilt. */
final readonly class OperationData
{
    private const DECIMALS = ['amount', 'to_amount', 'rate', 'fee', 'actual', 'reinvested'];

    private const INTEGERS = ['account_id', 'to_account_id', 'category_id', 'person_id', 'fixed_item_id', 'contributor_id', 'zakat_record_id'];

    /**
     * @param  list<array{karat: int, weight: string, description?: string|null}>  $pieces  gold bought
     * @param  list<array{piece_id: int, weight: string}>  $sold  gold sold
     */
    private function __construct(
        public string $uuid,
        public OperationType $type,
        public string $date,
        public ?BigDecimal $amount,
        public ?BigDecimal $to_amount,
        public ?BigDecimal $rate,
        public ?BigDecimal $fee,
        /** What was counted in a wallet; the adjustment is the difference. */
        public ?BigDecimal $actual,
        public ?BigDecimal $reinvested,
        public ?int $account_id,
        public ?int $to_account_id,
        public ?int $category_id,
        public ?int $person_id,
        public ?int $fixed_item_id,
        public ?int $contributor_id,
        public ?int $zakat_record_id,
        public ?string $description,
        public ?string $note,
        /** Money between me and the household fund: a loan, or my contribution. */
        public ?bool $as_loan,
        public ?string $storage_place,
        public array $pieces,
        public array $sold,
    ) {}

    /** @param array<string, mixed> $input */
    public static function from(array $input): self
    {
        $values = [];
        foreach (self::DECIMALS as $name) {
            $value = $input[$name] ?? null;
            if (is_float($value)) {
                throw new InvalidArgumentException("$name must be a string, not a float.");
            }
            $values[$name] = $value === null || $value === '' ? null : BigDecimal::of($value);
        }
        foreach (self::INTEGERS as $name) {
            $values[$name] = isset($input[$name]) ? (int) $input[$name] : null;
        }

        return new self(
            ...$values,
            uuid: strtolower((string) $input['uuid']),
            type: $input['type'] instanceof OperationType ? $input['type'] : OperationType::from($input['type']),
            date: (string) $input['date'],
            description: self::text($input['description'] ?? null),
            note: self::text($input['note'] ?? null),
            as_loan: $input['as_loan'] ?? null,
            storage_place: self::text($input['storage_place'] ?? null),
            pieces: $input['pieces'] ?? [],
            sold: $input['sold'] ?? [],
        );
    }

    /** @param array<string, mixed> $changes */
    public function with(array $changes): self
    {
        return self::from([...$this->payload(), 'uuid' => $this->uuid, 'type' => $this->type, 'date' => $this->date, 'description' => $this->description, 'note' => $this->note, ...$changes]);
    }

    /**
     * The part that has no column of its own.
     *
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        $payload = [];
        foreach ([...self::DECIMALS, ...self::INTEGERS, 'as_loan', 'storage_place', 'pieces', 'sold'] as $name) {
            $value = $this->{$name};
            if ($value !== null && $value !== []) {
                $payload[$name] = $value instanceof BigDecimal ? (string) $value : $value;
            }
        }

        return $payload;
    }

    private static function text(mixed $value): ?string
    {
        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
