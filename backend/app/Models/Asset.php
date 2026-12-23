<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $share_percent
 * @property string|null $note
 * @property Carbon|null $archived_at
 */
class Asset extends Model
{
    protected $fillable = ['name', 'share_percent', 'note', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['share_percent' => 'decimal:3', 'archived_at' => 'datetime'];
    }

    /** @return HasMany<AssetValuation, $this> */
    public function valuations(): HasMany
    {
        return $this->hasMany(AssetValuation::class);
    }

    public function valuationOn(?string $date = null): ?AssetValuation
    {
        return $this->valuations()->when($date, fn ($query) => $query->where('date', '<=', $date))->orderByDesc('date')->first();
    }
}
