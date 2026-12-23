<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $key
 * @property mixed $value
 * @property Carbon|null $created_at
 */
class Setting extends Model
{
    protected $primaryKey = 'key';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['key', 'value'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['value' => 'json'];
    }

    public static function read(string $key, mixed $default = null): mixed
    {
        return self::query()->find($key)->value ?? $default;
    }

    /** Null forgets it. */
    public static function write(string $key, mixed $value): void
    {
        if ($value === null) {
            self::query()->whereKey($key)->delete();

            return;
        }
        self::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
