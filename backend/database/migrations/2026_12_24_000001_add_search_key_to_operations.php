<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Description and note, folded the way people search Arabic.
        Schema::table('operations', fn (Blueprint $table) => $table->text('search_key')->nullable()->after('description_key'));
    }

    public function down(): void
    {
        Schema::table('operations', fn (Blueprint $table) => $table->dropColumn('search_key'));
    }
};
