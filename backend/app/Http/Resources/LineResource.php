<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Line;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Line */
class LineResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid, 'version' => $this->version, 'ledger' => $this->ledger->value, 'date' => $this->date->format('Y-m-d'),
            'description' => $this->description, 'amount' => (string) $this->amount, 'is_drawer' => $this->is_drawer, 'person_id' => $this->person_id,
        ];
    }
}
