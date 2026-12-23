<?php

declare(strict_types=1);

namespace App\Models;

use App\Casts\MoneyCast;
use App\Enums\Direction;
use App\Enums\Scope;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;

/**
 * Counted income or spending, always positive and in EGP.
 *
 * @property Scope $scope
 * @property Direction $direction
 * @property int|null $category_id
 * @property int|null $person_id
 * @property BigDecimal $amount
 */
class Effect extends Model
{
    public $timestamps = false;

    protected $fillable = ['date', 'scope', 'direction', 'category_id', 'person_id', 'amount'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'date:Y-m-d', 'scope' => Scope::class, 'direction' => Direction::class, 'amount' => MoneyCast::class];
    }
}
