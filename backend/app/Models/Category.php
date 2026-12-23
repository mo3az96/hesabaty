<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\Direction;
use App\Support\ArabicText;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 * @property Direction $direction
 * @property string|null $system_key
 */
class Category extends Model
{
    public const HOUSEHOLD = 'household';

    public const FEES = 'fees';

    public const BAD_DEBT = 'bad_debt';

    public const DEBT_FORGIVEN = 'debt_forgiven';

    public const UNRECORDED = 'unrecorded';

    public const UNRECORDED_INCOME = 'unrecorded_income';

    public const PROJECT_PROFIT = 'project_profit';

    public const ZAKAT = 'zakat';

    public const SALARY = 'salary';

    /** The app files things under these by itself, so they can be renamed but not put away. */
    private const FIXED = [
        self::HOUSEHOLD, self::FEES, self::BAD_DEBT, self::DEBT_FORGIVEN, self::UNRECORDED, self::UNRECORDED_INCOME, self::PROJECT_PROFIT, self::ZAKAT, self::SALARY,
    ];

    protected $fillable = ['name', 'direction', 'system_key', 'sort', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['direction' => Direction::class, 'archived_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::saving(fn (Category $category) => $category->setAttribute('name_key', ArabicText::key($category->name)));
    }

    public function isFixed(): bool
    {
        return in_array($this->system_key, self::FIXED, true);
    }
}
