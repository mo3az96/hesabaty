<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $start_date
 * @property string $label
 */
class Month extends Model
{
    protected $fillable = ['start_date', 'label'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['start_date' => 'date:Y-m-d'];
    }
}
