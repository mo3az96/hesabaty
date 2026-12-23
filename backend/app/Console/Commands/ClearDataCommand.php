<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\AccountKind;
use App\Models\Operation;
use App\Models\Setting;
use App\Support\Backups;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** From trying the app to using it. */
class ClearDataCommand extends Command
{
    protected $signature = 'app:clear-data {--lists : Also people, contributors, fixed items, the weekly budget and the profit rate}';

    protected $description = 'Delete every operation and balance; keep the login and the lists';

    public function handle(Backups $backups): int
    {
        $this->warn('This deletes '.Operation::withTrashed()->count().' operations, with all balances, months, gold, jam\'iyas, other assets, zakat years and people\'s accounts.');
        $lists = (bool) $this->option('lists');
        $this->line($lists
            ? 'It also deletes people, contributors, fixed items, the budget and the profit rate. It keeps the login, wallets, categories and prices.'
            : 'It keeps the login, wallets, categories, people\'s names, contributors, fixed items, budget and prices.');
        if (Setting::read('setup_done', false)) {
            $this->warn('The opening balances are marked as finished, so this looks like real data.');
        }
        if ($this->ask('Type "clear" to go on') !== 'clear') {
            $this->line('Nothing was changed.');

            return self::FAILURE;
        }
        if (! $backups->make()) {
            $this->error('The backup failed. Nothing was changed.');

            return self::FAILURE;
        }

        DB::transaction(function () use ($lists): void {
            foreach (['gold_sales', 'operations', 'zakat_records', 'zakat_choices', 'worth_snapshots', 'months', 'house_weeks', 'assets', 'jamiyas'] as $table) {
                DB::table($table)->delete();
            }
            DB::table('accounts')->whereIn('kind', [AccountKind::Person->value, AccountKind::Jamiya->value])->delete();
            Setting::query()->whereIn('key', ['setup_done', 'opening_date', 'backup_downloaded_at'])->delete();
            if ($lists) {
                foreach (['fixed_items', 'contributors', 'people'] as $table) {
                    DB::table($table)->delete();
                }
                Setting::query()->whereIn('key', ['weekly_budget', 'profit_rate'])->delete();
            }
        });
        $this->info('Done. A backup from just before is in app:restore --list.');

        return self::SUCCESS;
    }
}
