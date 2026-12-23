<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Effect;
use App\Models\Movement;
use App\Models\Operation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Operation */
class OperationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id, 'uuid' => $this->uuid, 'type' => $this->type->value, 'is_transfer' => $this->type->isTransfer(),
            'date' => $this->date->format('Y-m-d'), 'description' => $this->description, 'note' => $this->note,
            'category_id' => $this->category_id, 'person_id' => $this->person_id, 'contributor_id' => $this->contributor_id, 'fixed_item_id' => $this->fixed_item_id, 'version' => $this->version,
            // What was entered, to fill the form again.
            'input' => (object) $this->payload,
            'movements' => $this->movements->map(fn (Movement $m): array => ['account_id' => $m->account_id, 'amount' => (string) $m->amount]),
            'effects' => $this->effects->map(fn (Effect $e): array => ['scope' => $e->scope->value, 'direction' => $e->direction->value, 'amount' => (string) $e->amount]),
        ];
    }
}
