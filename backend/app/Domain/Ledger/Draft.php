<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\Direction;
use App\Enums\OperationType;
use App\Enums\Scope;
use App\Models\Account;
use App\Support\Decimal;
use Brick\Math\BigDecimal;

/** Everything one operation writes. */
final class Draft
{
    /** @var array<int, BigDecimal> signed amounts by account id */
    public array $movements = [];

    /** @var list<array{scope: Scope, direction: Direction, category_id: int|null, person_id: int|null, amount: BigDecimal}> */
    public array $effects = [];

    /** @var array{storage_place: string|null, cost: BigDecimal, pieces: list<array{karat: int, weight: BigDecimal, description: string|null, cost: BigDecimal}>}|null */
    public ?array $lot = null;

    /** @var list<array{gold_piece_id: int, weight: BigDecimal, cost: BigDecimal, proceeds: BigDecimal}> */
    public array $goldSales = [];

    /** The category shown on the operation itself. */
    public ?int $categoryId = null;

    /** @var array<string, mixed> values worked out here that a later rebuild must repeat */
    public array $settled = [];

    public function __construct(public OperationType $type) {}

    public function move(Account $account, BigDecimal $amount): self
    {
        $sum = ($this->movements[$account->id] ?? BigDecimal::zero())->plus(Decimal::money($amount));
        $this->movements[$account->id] = $sum;

        return $this;
    }

    public function count(Scope $scope, Direction $direction, BigDecimal $amount, ?int $categoryId = null, ?int $personId = null): self
    {
        $this->effects[] = ['scope' => $scope, 'direction' => $direction, 'category_id' => $categoryId, 'person_id' => $personId, 'amount' => Decimal::money($amount)];

        return $this;
    }
}
