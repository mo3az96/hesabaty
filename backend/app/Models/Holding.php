<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\QuantityCast;
use App\Enums\HoldingType;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Something I own outside the notebook.
 *
 * @property int $id
 * @property string $name
 * @property HoldingType $type
 * @property BigDecimal $quantity
 * @property int|null $karat
 * @property bool $counts_for_zakat
 * @property int $sort
 * @property Carbon $updated_on
 */
class Holding extends Model
{
    protected $fillable = ['name', 'type', 'quantity', 'karat', 'counts_for_zakat', 'sort', 'updated_on'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['type' => HoldingType::class, 'quantity' => QuantityCast::class, 'karat' => 'integer', 'counts_for_zakat' => 'boolean', 'sort' => 'integer', 'updated_on' => 'date:Y-m-d'];
    }
}
