<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The terms of a rotating savings circle. Its money is an ordinary account.
        Schema::create('jamiyas', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('account_id')->unique()->constrained()->restrictOnDelete();
            $table->decimal('instalment', 15, 2);
            $table->unsignedSmallInteger('months');
            $table->date('start_month');
            $table->unsignedSmallInteger('my_turn');
            // Null means instalment times months.
            $table->decimal('payout', 15, 2)->nullable();
            $table->boolean('fed_by_profit')->default(false);
            // Where it stood when it was entered; the account's opening balance follows from these two.
            $table->unsignedSmallInteger('paid_before')->default(0);
            $table->boolean('received_before')->default(false);
            $table->timestamps();
        });

        // Land and the like: worth something, but nothing moves in or out of it.
        Schema::create('assets', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 60);
            $table->decimal('share_percent', 6, 3)->default(100);
            $table->string('note', 1000)->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        Schema::create('asset_valuations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('asset_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->decimal('total_value', 15, 2);
            $table->decimal('share_value', 15, 2);
            $table->unique(['asset_id', 'date']);
        });
    }

    public function down(): void
    {
        foreach (['asset_valuations', 'assets', 'jamiyas'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
