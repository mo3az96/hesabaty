<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('fixed_items', function (Blueprint $table): void {
            // Paid out of the project's profit on the 1st, up to and including the last month.
            $table->boolean('fed_by_profit')->default(false)->after('account_id');
            $table->date('last_month')->nullable()->after('fed_by_profit');
        });
    }

    public function down(): void
    {
        Schema::table('fixed_items', fn (Blueprint $table) => $table->dropColumn(['fed_by_profit', 'last_month']));
    }
};
