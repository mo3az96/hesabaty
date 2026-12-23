<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationData;
use App\Enums\PriceKind;
use App\Models\Account;
use App\Models\Month;
use App\Models\Price;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;
use RuntimeException;

/** Invented figures for trying the app on a developer's machine: sign in as demo / demo-password. */
class DemoSeeder extends Seeder
{
    private const OPENING = ['pocket' => '1250', 'drawer' => '18400', 'savings' => '52000', 'usd_bank' => '300', 'house_week' => '1100', 'house_drawer' => '7500', 'project' => '80000'];

    public function run(Ledger $ledger): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('Demo data is for development only.');
        }
        $this->call(DatabaseSeeder::class);
        User::query()->firstOrCreate(['username' => 'demo'], ['name' => 'Demo', 'password' => 'demo-password']);

        $start = today()->startOfMonth();
        Month::query()->firstOrCreate(['start_date' => $start->format('Y-m-d')], ['label' => $start->translatedFormat('F Y')]);
        Price::query()->create(['kind' => PriceKind::UsdEgp, 'value' => '50', 'source' => 'manual', 'effective_at' => $start]);

        $account = fn (string $key): int => Account::query()->where('system_key', $key)->firstOrFail()->id;
        $record = fn (string $type, array $input) => $ledger->record(OperationData::from(['uuid' => (string) Str::uuid(), 'type' => $type, 'date' => $start->format('Y-m-d'), ...$input]), true);

        foreach (self::OPENING as $key => $amount) {
            $record('opening', ['account_id' => $account($key), 'amount' => $amount]);
        }
        $record('income', ['account_id' => $account('drawer'), 'amount' => '15000', 'description' => 'مرتب']);
        foreach ([['قهوة', '65'], ['مواصلات', '120.50'], ['سوبر ماركت', '840']] as [$what, $amount]) {
            $record('expense', ['account_id' => $account('pocket'), 'amount' => $amount, 'description' => $what]);
        }
    }
}
