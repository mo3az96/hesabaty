<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AccountKind;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property AccountKind $kind
 * @property string $currency
 * @property string $name
 * @property string|null $system_key
 * @property int|null $person_id
 * @property Carbon|null $archived_at
 * @property bool $is_loan
 * @property Carbon|null $due_date
 */
class Account extends Model
{
    public const HOUSE_DRAWER = 'house_drawer';

    public const HOUSE_WEEK = 'house_week';

    public const FUND_LOAN = 'fund_loan';

    public const PROFIT_DUE = 'profit_due';

    public const PROJECT = 'project';

    protected $fillable = ['kind', 'currency', 'name', 'system_key', 'person_id', 'sort', 'archived_at', 'is_loan', 'due_date'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['kind' => AccountKind::class, 'archived_at' => 'datetime', 'is_loan' => 'boolean', 'due_date' => 'date:Y-m-d'];
    }

    /** @return BelongsTo<Person, $this> */
    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }

    public function isForeign(): bool
    {
        return $this->currency !== 'EGP';
    }
}
