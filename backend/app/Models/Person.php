<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 * @property bool $archived
 */
class Person extends Model
{
    protected $fillable = ['name', 'archived'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['archived' => 'boolean'];
    }
}
