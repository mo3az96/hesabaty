<?php

declare(strict_types=1);

use App\Support\Backups;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** A made-up dump in the format of mariadb-dump. */
function dumpZip(string $name, string $sql): void
{
    $path = Storage::disk('backups')->path("hesabaty/$name");
    @mkdir(dirname($path), recursive: true);
    $zip = new ZipArchive;
    $zip->open($path, ZipArchive::CREATE);
    $zip->addFromString('db-dumps/mysql-x.sql', $sql);
    $zip->close();
}

it('restores a backup into another database, and refuses one that is cut short or from the old app', function (): void {
    $scratch = config('database.connections.'.config('database.default').'.database').'_restore';
    // On its own connection: creating a database would end the test's transaction.
    config(['database.connections.admin' => config('database.connections.'.config('database.default'))]);
    DB::connection('admin')->unprepared("CREATE DATABASE IF NOT EXISTS `$scratch`");
    config(['database.connections.scratch' => [...config('database.connections.admin'), 'database' => $scratch]]);
    $db = DB::connection('scratch');
    $db->unprepared('DROP TABLE IF EXISTS leftover, `lines`; CREATE TABLE leftover (id INT)');

    $sql = "/*M!999999\\- enable the sandbox mode */ \n\n/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;\nDROP TABLE IF EXISTS `lines`;\n/*!40101 SET character_set_client = utf8mb4 */;\nCREATE TABLE `lines` (\n  `id` int(11),\n  `description` text\n);\nINSERT INTO `lines` VALUES\n(1,'سطر;\\n-- تاني'),\n(2,NULL);\n";
    dumpZip('whole.zip', $sql.'/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;');
    dumpZip('cut.zip', $sql);
    dumpZip('old.zip', str_replace('`lines`', '`operations`', $sql).'/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;');

    expect(fn () => app(Backups::class)->load(Storage::disk('backups')->path('hesabaty/cut.zip'), $db))->toThrow(RuntimeException::class, 'cut short')
        ->and(fn () => app(Backups::class)->load(Storage::disk('backups')->path('hesabaty/old.zip'), $db))->toThrow(RuntimeException::class, 'v5-full')
        ->and($db->getSchemaBuilder()->hasTable('leftover'))->toBeTrue();

    $this->artisan('app:restore', ['backup' => 'whole.zip', '--database' => $scratch])->assertSuccessful();
    expect($db->table('lines')->orderBy('id')->pluck('description')->all())->toBe(["سطر;\n-- تاني", null])
        ->and($db->getSchemaBuilder()->hasTable('leftover'))->toBeFalse();
    $this->artisan('app:restore', ['backup' => 'nothing.zip'])->assertFailed();
    $this->artisan('app:restore', ['backup' => 'whole.zip'])->expectsQuestion('Type "restore" to go on', 'no')->assertFailed();

    DB::connection('admin')->unprepared("DROP DATABASE `$scratch`");
});
