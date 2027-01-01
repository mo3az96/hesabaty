<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Setting;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use ZipArchive;

/** The database backups on this server: made nightly and before every update. */
class Backups
{
    private const DOWNLOADED = 'backup_downloaded_at';

    /** Beside the folder that the clean-up looks at, so nothing in it is ever deleted. */
    private const KEPT = 'kept';

    /** @return list<array{name: string, size: int, at: string}> newest first */
    public function all(): array
    {
        $disk = Storage::disk('backups');
        $files = array_filter($disk->files(config('backup.backup.name')), fn (string $path): bool => str_ends_with($path, '.zip'));
        $list = array_map(fn (string $path): array => [
            'name' => basename($path), 'size' => $disk->size($path), 'at' => date(DATE_ATOM, $disk->lastModified($path)),
        ], array_values($files));
        usort($list, fn (array $a, array $b): int => [$b['at'], $b['name']] <=> [$a['at'], $a['name']]);

        return $list;
    }

    public function path(string $name): ?string
    {
        $path = config('backup.backup.name').'/'.basename($name);

        return str_ends_with($name, '.zip') && Storage::disk('backups')->exists($path) ? Storage::disk('backups')->path($path) : null;
    }

    /** Called once a copy has arrived on a device of mine. */
    public function downloaded(): void
    {
        Setting::write(self::DOWNLOADED, now()->toAtomString());
    }

    public function lastDownload(): ?string
    {
        return Setting::read(self::DOWNLOADED);
    }

    /** Puts a copy of the newest backup aside for good, and returns its name. It must have been made within the hour. */
    public function keepNewest(): string
    {
        $newest = $this->all()[0] ?? null;
        if ($newest === null || now()->subHour()->isAfter($newest['at'])) {
            throw new RuntimeException('There is no backup from the last hour. Nothing was changed.');
        }
        $disk = Storage::disk('backups');
        $kept = self::KEPT."/v5-full-{$newest['name']}";
        if (! $disk->exists($kept)) {
            $disk->copy(config('backup.backup.name').'/'.$newest['name'], $kept);
        }
        if ($disk->size($kept) !== $newest['size']) {
            throw new RuntimeException("The copy of {$newest['name']} is not complete. Nothing was changed.");
        }

        return $kept;
    }

    public function make(): bool
    {
        return Artisan::call('backup:run', ['--only-db' => true, '--disable-notifications' => true]) === 0;
    }

    /** Replaces everything in the connection's database with what the backup holds. Returns the number of statements run. */
    public function load(string $zipPath, Connection $connection): int
    {
        $zip = new ZipArchive;
        if ($zip->open($zipPath) !== true) {
            throw new RuntimeException("Cannot open $zipPath.");
        }
        $password = (string) config('backup.backup.password');
        if ($password !== '') {
            $zip->setPassword($password);
        }
        $entry = null;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            if (str_ends_with((string) $zip->getNameIndex($i), '.sql')) {
                $entry = (string) $zip->getNameIndex($i);
            }
        }
        $sql = $entry === null ? false : $zip->getStream($entry);
        if ($sql === false) {
            throw new RuntimeException("There is no readable database in $zipPath.");
        }
        // Read it through before anything is dropped: a whole dump ends by putting back the settings it changed at its start.
        $statements = [];
        $statement = '';
        while (($line = fgets($sql)) !== false) {
            if ($statement === '' && (trim($line) === '' || str_starts_with($line, '--') || str_starts_with($line, '/*M!999999'))) {
                continue;
            }
            $statement .= $line;
            // Line breaks inside data are written as \n, so a semicolon at the end of a line always ends a statement.
            if (str_ends_with(rtrim($line), ';')) {
                $statements[] = $statement;
                $statement = '';
            }
        }
        $zip->close();
        if ($statement !== '' || ! str_contains(end($statements) ?: '', 'SQL_NOTES=@OLD_SQL_NOTES')) {
            throw new RuntimeException('The backup is cut short. Nothing was changed.');
        }
        // The next migration would empty it again.
        if (! array_filter($statements, fn (string $one): bool => str_starts_with($one, 'CREATE TABLE `lines`'))) {
            throw new RuntimeException('This backup is from the old app, and needs its code (git tag v5-full). Nothing was changed.');
        }

        $connection->getSchemaBuilder()->dropAllTables();
        foreach ($statements as $one) {
            $connection->unprepared($one);
        }

        return count($statements);
    }
}
