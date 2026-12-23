<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $key
 * @property bool $included
 * @property string $percent
 */
class ZakatChoice extends Model
{
    protected $fillable = ['key', 'included', 'percent'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['included' => 'boolean'];
    }
}
