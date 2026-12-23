<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // What I decided about each asset and debt. No row means the default for its kind.
        Schema::create('zakat_choices', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 40)->unique();
            $table->boolean('included');
            $table->decimal('percent', 5, 2)->default(100);
            $table->timestamps();
        });

        // One per Hijri year, frozen as it was on its day, or an older year added by hand.
        Schema::create('zakat_records', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->unsignedSmallInteger('hijri_year')->unique();
            $table->date('date')->nullable();
            $table->boolean('by_hand')->default(false);
            $table->decimal('due', 15, 2);
            // Only for a year added by hand: other payments are operations.
            $table->decimal('paid_before', 15, 2)->default(0);
            // Prices, nisab, rate, total and every line.
            $table->json('snapshot')->nullable();
            $table->timestamps();
        });

        Schema::table('operations', function (Blueprint $table): void {
            $table->foreignId('zakat_record_id')->nullable()->after('contributor_id')->constrained()->restrictOnDelete();
        });

        Schema::create('worth_snapshots', function (Blueprint $table): void {
            $table->id();
            $table->date('date')->unique();
            $table->decimal('total', 15, 2);
            $table->json('lines');
            // False when a price was missing, so that part of it is not in the total.
            $table->boolean('complete');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::table('operations', fn (Blueprint $table) => $table->dropConstrainedForeignId('zakat_record_id'));
        foreach (['worth_snapshots', 'zakat_records', 'zakat_choices'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
