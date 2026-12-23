<?php

declare(strict_types=1);

namespace App\Models;

use App\Support\ArabicText;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 */
class Person extends Model
{
    protected $fillable = ['name', 'archived_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['archived_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::saving(fn (Person $person) => $person->setAttribute('name_key', ArabicText::key($person->name)));
    }
}
