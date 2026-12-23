<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Who pays into the household fund, and how much is expected of each every month.
        Schema::create('contributors', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 60);
            $table->decimal('amount', 15, 2);
            $table->boolean('is_me')->default(false);
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        // Expenses that come back every month.
        Schema::create('fixed_items', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 60);
            $table->decimal('amount', 15, 2);
            $table->foreignId('category_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('person_id')->nullable()->constrained('people')->restrictOnDelete();
            $table->foreignId('account_id')->nullable()->constrained()->restrictOnDelete();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        // Weeks follow from the month's start date. A row exists only where the owner chose a budget for one.
        Schema::create('house_weeks', function (Blueprint $table): void {
            $table->id();
            $table->date('start_date')->unique();
            $table->string('mode', 10);
            $table->decimal('budget', 15, 2)->nullable();
            $table->timestamps();
        });

        Schema::table('operations', function (Blueprint $table): void {
            $table->foreignId('fixed_item_id')->nullable()->after('person_id')->constrained()->restrictOnDelete();
            $table->foreignId('contributor_id')->nullable()->after('fixed_item_id')->constrained()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('operations', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('fixed_item_id');
            $table->dropConstrainedForeignId('contributor_id');
        });
        foreach (['house_weeks', 'fixed_items', 'contributors'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
