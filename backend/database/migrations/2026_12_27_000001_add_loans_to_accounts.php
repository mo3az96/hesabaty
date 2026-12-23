<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', function (Blueprint $table): void {
            // Only for accounts with people: one loan to be paid back, or an ongoing give and take.
            $table->boolean('is_loan')->default(false);
            $table->date('due_date')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('accounts', fn (Blueprint $table) => $table->dropColumn(['is_loan', 'due_date']));
    }
};
