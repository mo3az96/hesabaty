<?php

declare(strict_types=1);

use App\Support\Backups;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Replaces the accounting app (git tag v5-full) with the notebook: every old table goes, the user and the sign-in stay.
 *
 * On a database that held the old app it stops, before changing anything, unless there is a user and a backup from just now.
 * That backup is put aside, where the clean-up does not reach it.
 */
return new class extends Migration
{
    /** Tables of the old app. Some names are used again. */
    private const OLD = [
        'accounts', 'asset_valuations', 'assets', 'categories', 'contributors', 'effects', 'fixed_items', 'gold_lots', 'gold_pieces', 'gold_sales',
        'house_weeks', 'jamiyas', 'months', 'movements', 'operations', 'people', 'prices', 'settings', 'worth_snapshots', 'zakat_choices', 'zakat_records',
    ];

    private const NEW = ['lines', 'holdings'];

    public function up(): void
    {
        $present = array_filter(self::OLD, fn (string $table): bool => Schema::hasTable($table));
        if ($present !== []) {
            if (DB::table('users')->doesntExist()) {
                throw new RuntimeException('There is no user in this database, so nobody could sign in afterwards. Nothing was changed.');
            }
            app(Backups::class)->keepNewest();
        }

        // Drops cannot be rolled back. After an interruption this runs again from the top.
        Schema::withoutForeignKeyConstraints(function (): void {
            foreach ([...self::OLD, ...self::NEW] as $table) {
                Schema::dropIfExists($table);
            }
        });
        DB::table('cache')->delete();

        Schema::create('people', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 60)->unique();
            $table->boolean('archived')->default(false);
            $table->timestamps();
        });

        Schema::create('lines', function (Blueprint $table): void {
            $table->id();
            $table->uuid()->unique();
            $table->string('ledger', 10);
            $table->date('date');
            $table->string('description', 120);
            // The description folded for searching.
            $table->string('search_key', 120);
            $table->decimal('amount', 15, 2);
            $table->boolean('is_drawer')->default(false);
            $table->foreignId('person_id')->nullable()->constrained('people')->restrictOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();
            $table->softDeletes();
            $table->index(['ledger', 'date']);
        });

        Schema::create('holdings', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 60);
            $table->string('type', 10);
            $table->decimal('quantity', 16, 3);
            $table->unsignedTinyInteger('karat')->nullable();
            $table->boolean('counts_for_zakat')->default(false);
            $table->unsignedInteger('sort')->default(0);
            $table->date('updated_on');
            $table->timestamps();
        });

        Schema::create('prices', function (Blueprint $table): void {
            $table->string('kind', 10)->primary();
            $table->decimal('value', 18, 6);
            $table->string('source', 40);
            $table->boolean('fixed')->default(false);
            $table->dateTime('priced_at');
        });

        Schema::create('settings', function (Blueprint $table): void {
            $table->string('key', 60)->primary();
            $table->json('value');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        throw new RuntimeException('The old data is only in the backup. See docs/DEPLOY.md.');
    }
};
