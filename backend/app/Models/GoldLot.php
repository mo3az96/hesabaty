<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $operation_id
 * @property Carbon $date
 * @property string|null $storage_place
 * @property BigDecimal $cost
 * @property Operation $operation
 */
class GoldLot extends Model
{
    public $timestamps = false;

    protected $fillable = ['date', 'cost', 'storage_place'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'cost' => MoneyCast::class];
    }

    /** @return BelongsTo<Operation, $this> */
    public function operation(): BelongsTo
    {
        return $this->belongsTo(Operation::class);
    }

    /** @return HasMany<GoldPiece, $this> */
    public function pieces(): HasMany
    {
        return $this->hasMany(GoldPiece::class);
    }
}
