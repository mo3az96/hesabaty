<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\OperationType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * One thing the user did. Written only by App\Domain\Ledger.
 *
 * @property int $id
 * @property string $uuid
 * @property OperationType $type
 * @property Carbon $date
 * @property string|null $description
 * @property string|null $description_key
 * @property int|null $category_id
 * @property int|null $person_id
 * @property int|null $fixed_item_id
 * @property int|null $contributor_id
 * @property int|null $zakat_record_id
 * @property string|null $note
 * @property array<string, mixed> $payload
 * @property int $version
 */
class Operation extends Model
{
    use SoftDeletes;

    protected $fillable = ['uuid', 'type', 'date', 'description', 'description_key', 'search_key', 'category_id', 'person_id', 'fixed_item_id', 'contributor_id', 'zakat_record_id', 'note', 'payload', 'version'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['type' => OperationType::class, 'date' => 'date:Y-m-d', 'payload' => 'array', 'version' => 'integer'];
    }

    /** @return HasMany<Movement, $this> */
    public function movements(): HasMany
    {
        return $this->hasMany(Movement::class);
    }

    /** @return HasMany<Effect, $this> */
    public function effects(): HasMany
    {
        return $this->hasMany(Effect::class);
    }

    /** @return HasOne<GoldLot, $this> */
    public function goldLot(): HasOne
    {
        return $this->hasOne(GoldLot::class);
    }

    /** @return HasMany<GoldSale, $this> */
    public function goldSales(): HasMany
    {
        return $this->hasMany(GoldSale::class);
    }
}
