<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Account;
use Brick\Math\BigDecimal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Account */
class AccountResource extends JsonResource
{
    public function __construct(Account $account, private readonly ?BigDecimal $balance)
    {
        parent::__construct($account);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id, 'kind' => $this->kind->value, 'key' => $this->system_key, 'name' => $this->name,
            'currency' => $this->currency, 'person_id' => $this->person_id, 'archived' => $this->archived_at !== null, 'balance' => (string) ($this->balance ?? '0.00'),
        ];
    }
}
