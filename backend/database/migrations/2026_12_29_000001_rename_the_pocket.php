<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // A name the owner chose is left alone.
        DB::table('accounts')->where('system_key', 'pocket')->where('name', 'الجيب')->update(['name' => 'المحفظة']);
    }

    public function down(): void
    {
        DB::table('accounts')->where('system_key', 'pocket')->where('name', 'المحفظة')->update(['name' => 'الجيب']);
    }
};
