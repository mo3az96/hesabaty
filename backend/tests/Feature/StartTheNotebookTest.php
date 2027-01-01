<?php

declare(strict_types=1);

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/** In a database of its own: creating and dropping tables would end the test's transaction. */
beforeEach(function (): void {
    $this->usual = config('database.default');
    $this->name = config("database.connections.{$this->usual}.database").'_wipe';
    config(['database.connections.admin' => config("database.connections.{$this->usual}")]);
    DB::connection('admin')->unprepared("DROP DATABASE IF EXISTS `{$this->name}`; CREATE DATABASE `{$this->name}`");
    config(['database.connections.wipe' => [...config('database.connections.admin'), 'database' => $this->name], 'database.default' => 'wipe']);

    (require database_path('migrations/2026_12_23_000001_create_users_and_framework_tables.php'))->up();
    // A few of the old app's tables, tied to each other, and one name that is used again.
    DB::unprepared("CREATE TABLE people (id BIGINT UNSIGNED PRIMARY KEY, name VARCHAR(50)); INSERT INTO people VALUES (1, 'x');
        CREATE TABLE operations (id BIGINT UNSIGNED PRIMARY KEY, person_id BIGINT UNSIGNED, FOREIGN KEY (person_id) REFERENCES people (id)); INSERT INTO operations VALUES (1, 1);
        CREATE TABLE movements (operation_id BIGINT UNSIGNED, FOREIGN KEY (operation_id) REFERENCES operations (id)); INSERT INTO movements VALUES (1);
        CREATE TABLE settings (`key` VARCHAR(50) PRIMARY KEY, value TEXT); INSERT INTO settings VALUES ('x', '1');
        INSERT INTO cache VALUES ('x', 'y', 1)");
    $this->user = fn () => DB::table('users')->insert(['username' => 'owner', 'name' => 'Me', 'password' => Hash::make('abc'), 'remember_token' => 'token']);
    $this->backup = fn () => Storage::disk('backups')->put('hesabaty/2027-01-01-10-00-00.zip', 'old data');
    $this->migrate = fn () => (require database_path('migrations/2027_01_01_000001_start_the_notebook.php'))->up();
});

afterEach(function (): void {
    DB::connection('admin')->unprepared("DROP DATABASE `{$this->name}`");
    config(['database.default' => $this->usual]);
});

it('keeps the user able to sign in and leaves every other table empty', function (): void {
    ($this->user)();
    ($this->backup)();
    $before = (array) DB::table('users')->sole();
    ($this->migrate)();

    expect((array) DB::table('users')->sole())->toBe($before);
    $tables = array_column(Schema::getTables(schema: $this->name), 'name');
    sort($tables);
    expect($tables)->toBe(['cache', 'cache_locks', 'holdings', 'lines', 'people', 'prices', 'sessions', 'settings', 'users']);
    foreach (array_diff($tables, ['users']) as $table) {
        expect(DB::table($table)->count())->toBe(0, $table);
    }
    $this->postJson('/api/v1/auth/login', ['username' => 'owner', 'password' => 'abc'])->assertOk();
    $this->getJson('/api/v1/notebook?month=2027-01')->assertOk()->assertJsonPath('data.balances', ['me' => '0.00', 'house' => '0.00'])->assertJsonPath('data.people', []);

    // The last old backup is out of the clean-up's reach.
    Storage::disk('backups')->assertExists('kept/v5-full-2027-01-01-10-00-00.zip');
    // Cut off half way, it can run again.
    ($this->migrate)();
    expect(DB::table('users')->count())->toBe(1);
});

it('stops before changing anything when there is no user or no fresh backup', function (): void {
    ($this->backup)();
    expect($this->migrate)->toThrow(RuntimeException::class, 'no user');
    ($this->user)();
    $this->travel(2)->hours();
    expect($this->migrate)->toThrow(RuntimeException::class, 'no backup')
        ->and(DB::table('movements')->count())->toBe(1)->and(Schema::hasTable('lines'))->toBeFalse();
});
