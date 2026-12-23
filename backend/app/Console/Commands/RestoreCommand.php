<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Support\Backups;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class RestoreCommand extends Command
{
    protected $signature = 'app:restore {backup? : File name; the newest one if left out}
        {--list : Show the backups and stop}
        {--database= : Restore into this other database, to try a backup without touching the real one}';

    protected $description = 'Put the database back to how a backup recorded it';

    public function handle(Backups $backups): int
    {
        $all = $backups->all();
        if ($this->option('list') || $all === []) {
            $this->table(['Backup', 'Made', 'KB'], array_map(fn (array $b): array => [$b['name'], $b['at'], intdiv($b['size'], 1024)], $all));

            return $all === [] ? self::FAILURE : self::SUCCESS;
        }
        $name = (string) ($this->argument('backup') ?? $all[0]['name']);
        $path = $backups->path($name);
        if ($path === null) {
            $this->error("There is no backup called $name. See --list.");

            return self::FAILURE;
        }

        $default = (string) config('database.default');
        $live = (string) config("database.connections.$default.database");
        $other = $this->option('database');
        if ($other !== null && $other !== $live) {
            config(['database.connections.restore' => [...config("database.connections.$default"), 'database' => $other]]);
            $connection = DB::connection('restore');
            $count = $backups->load($path, $connection);
            $this->info("$name restored into $other ($count statements, {$connection->table('operations')->count()} operations). The real database was not touched.");

            return self::SUCCESS;
        }

        $this->warn("This replaces everything in $live with $name. Anything entered since then is lost.");
        if ($this->ask('Type "restore" to go on') !== 'restore') {
            $this->line('Nothing was changed.');

            return self::FAILURE;
        }
        if (! $backups->make()) {
            $this->error('The safety backup failed. Nothing was changed.');

            return self::FAILURE;
        }
        $this->call('down', ['--retry' => 15]);
        try {
            $backups->load($path, DB::connection());
            $this->call('migrate', ['--force' => true]);
        } finally {
            $this->call('up');
        }
        $this->info("$name restored. The state before it is in the newest backup.");

        return self::SUCCESS;
    }
}
