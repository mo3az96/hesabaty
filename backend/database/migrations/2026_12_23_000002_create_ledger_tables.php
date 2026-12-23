<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('people', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('name_key')->index();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('name_key')->index();
            $table->string('direction', 10);
            // Categories the app itself files things under. They can be renamed, not removed.
            $table->string('system_key', 40)->nullable()->unique();
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        // Anything that holds a balance. The balance itself is never stored: it is the sum of the movements.
        Schema::create('accounts', function (Blueprint $table): void {
            $table->id();
            $table->string('kind', 20)->index();
            $table->char('currency', 3);
            $table->string('name');
            $table->string('system_key', 40)->nullable()->unique();
            $table->foreignId('person_id')->nullable()->constrained('people')->restrictOnDelete();
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        // The month starts on payday. Operations are matched to it by date, never by a stored id.
        Schema::create('months', function (Blueprint $table): void {
            $table->id();
            $table->date('start_date')->unique();
            $table->string('label', 60);
            $table->timestamps();
        });

        Schema::create('operations', function (Blueprint $table): void {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('type', 30)->index();
            $table->date('date')->index();
            $table->string('description')->nullable();
            $table->string('description_key')->nullable()->index();
            $table->foreignId('category_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('person_id')->nullable()->constrained('people')->restrictOnDelete();
            $table->text('note')->nullable();
            // What the user entered. The rows below are rebuilt from it on every edit.
            $table->json('payload');
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('operation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->restrictOnDelete();
            $table->date('date');
            $table->decimal('amount', 15, 2);
            $table->index(['account_id', 'date']);
        });

        // What counts as income or spending, in EGP: personal, or of the household fund.
        Schema::create('effects', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('operation_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->string('scope', 10);
            $table->string('direction', 10);
            $table->foreignId('category_id')->nullable()->constrained()->restrictOnDelete();
            $table->foreignId('person_id')->nullable()->constrained('people')->restrictOnDelete();
            $table->decimal('amount', 15, 2);
            $table->index(['scope', 'date', 'direction']);
        });

        Schema::create('gold_lots', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('operation_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->decimal('cost', 15, 2);
            $table->string('storage_place')->nullable();
        });

        Schema::create('gold_pieces', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('gold_lot_id')->constrained()->cascadeOnDelete();
            $table->string('description')->nullable();
            $table->unsignedTinyInteger('karat');
            $table->decimal('weight', 10, 3);
            $table->decimal('cost', 15, 2);
        });

        Schema::create('gold_sales', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('operation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('gold_piece_id')->constrained()->restrictOnDelete();
            $table->date('date');
            $table->decimal('weight', 10, 3);
            $table->decimal('cost', 15, 2);
            $table->decimal('proceeds', 15, 2);
        });

        Schema::create('prices', function (Blueprint $table): void {
            $table->id();
            $table->string('kind', 20);
            $table->decimal('value', 15, 6);
            $table->string('source', 40);
            $table->dateTime('effective_at');
            $table->timestamps();
            $table->index(['kind', 'effective_at']);
        });

        Schema::create('settings', function (Blueprint $table): void {
            $table->string('key', 60)->primary();
            $table->json('value');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['settings', 'prices', 'gold_sales', 'gold_pieces', 'gold_lots', 'effects', 'movements', 'operations', 'months', 'accounts', 'categories', 'people'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
