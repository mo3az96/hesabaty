<?php

declare(strict_types=1);

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\NetWorth;
use App\Domain\Ledger\OperationData;
use App\Domain\Ledger\Totals;
use App\Enums\AccountKind;
use App\Enums\PriceKind;
use App\Enums\Scope;
use App\Models\Account;
use App\Models\Operation;
use App\Models\Person;
use App\Models\Price;
use Illuminate\Support\Str;

function account(string $key): Account
{
    return Account::query()->where('system_key', $key)->firstOrFail();
}

function personAccount(string $name = 'Person A', string $currency = 'EGP'): Account
{
    $person = Person::create(['name' => $name]);

    return Account::create(['kind' => AccountKind::Person, 'currency' => $currency, 'name' => $name, 'person_id' => $person->id]);
}

function jamiyaAccount(): Account
{
    return Account::create(['kind' => AccountKind::Jamiya, 'currency' => 'EGP', 'name' => 'Circle']);
}

/** Records an operation; accounts may be given as models or system keys. */
function record(string $type, array $input, bool $acceptNegative = true): Operation
{
    foreach (['account_id' => 'on', 'to_account_id' => 'to'] as $field => $short) {
        if (isset($input[$short])) {
            $input[$field] = ($input[$short] instanceof Account ? $input[$short] : account($input[$short]))->id;
            unset($input[$short]);
        }
    }

    return app(Ledger::class)->record(OperationData::from(['uuid' => (string) Str::uuid(), 'type' => $type, 'date' => '2027-01-10', ...$input]), $acceptNegative);
}

function transfer(Account|string $from, Account|string $to, string $amount, array $more = []): Operation
{
    return record('transfer', ['on' => $from, 'to' => $to, 'amount' => $amount, ...$more]);
}

function opening(Account|string $on, string $amount): Operation
{
    return record('opening', ['on' => $on, 'amount' => $amount, 'date' => '2027-01-01']);
}

function balance(Account|string $of): string
{
    return (string) app(Balances::class)->of(($of instanceof Account ? $of : account($of))->id);
}

function worth(): string
{
    return (string) app(NetWorth::class)->at()['total'];
}

/** @return array{income: string, expense: string} */
function counted(Scope $scope = Scope::Personal): array
{
    $totals = app(Totals::class)->between($scope, '2000-01-01', null);

    return ['income' => (string) $totals['income'], 'expense' => (string) $totals['expense']];
}

function price(PriceKind $kind, string $value): void
{
    Price::create(['kind' => $kind, 'value' => $value, 'source' => 'manual', 'effective_at' => '2027-01-01 00:00:00']);
}

/** A made-up starting position with something in every kind of account. */
function book(): object
{
    price(PriceKind::UsdEgp, '50');
    price(PriceKind::Gold24, '6000');
    $book = (object) ['person' => personAccount(), 'other' => personAccount('Person B'), 'jamiya' => jamiyaAccount()];
    foreach (['pocket' => '1000', 'drawer' => '40000', 'savings' => '20000', 'usd_bank' => '500', 'usd_drawer' => '100', 'house_week' => '700', 'house_drawer' => '9000', 'project' => '200000', 'profit_due' => '2000'] as $key => $amount) {
        opening($key, $amount);
    }
    opening($book->person, '10000');
    opening($book->jamiya, '6000');

    return $book;
}
