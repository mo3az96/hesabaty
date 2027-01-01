<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use App\Enums\Ledger;
use App\Support\ArabicText;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * One line of the notebook. Every balance in the app is a sum of these.
 *
 * @property int $id
 * @property string $uuid
 * @property Ledger $ledger
 * @property Carbon $date
 * @property string $description
 * @property string $search_key
 * @property BigDecimal $amount
 * @property bool $is_drawer
 * @property int|null $person_id
 * @property int $version
 */
class Line extends Model
{
    use SoftDeletes;

    protected $fillable = ['uuid', 'ledger', 'date', 'description', 'amount', 'is_drawer', 'person_id', 'version'];

    protected $attributes = ['is_drawer' => false, 'version' => 1];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['ledger' => Ledger::class, 'date' => 'date:Y-m-d', 'amount' => MoneyCast::class, 'is_drawer' => 'boolean', 'person_id' => 'integer', 'version' => 'integer'];
    }

    protected static function booted(): void
    {
        static::saving(function (Line $line): void {
            $line->search_key = ArabicText::key($line->description);
            // People belong to my own spending.
            if ($line->ledger === Ledger::House || $line->is_drawer) {
                $line->person_id = null;
            }
        });
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
