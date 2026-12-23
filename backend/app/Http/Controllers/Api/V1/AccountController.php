<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Chart;
use App\Enums\AccountKind;
use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Models\Person;
use App\Support\ArabicText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Wallets, and the running account with a person. */
final class AccountController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'kind' => ['required', Rule::in([AccountKind::Wallet->value, AccountKind::Savings->value, AccountKind::Person->value])],
            'name' => ['required', 'string', 'max:60'],
            'currency' => ['required', 'in:EGP,USD'],
        ]);
        $name = trim($input['name']);
        $taken = Account::query()->where('kind', $input['kind'])->where('currency', $input['currency'])->get()
            ->contains(fn (Account $a): bool => ArabicText::key($a->name) === ArabicText::key($name));
        if ($taken) {
            throw Chart::error('name', 'name_taken');
        }

        $account = DB::transaction(function () use ($input, $name): Account {
            $person = $input['kind'] === AccountKind::Person->value
                ? Person::query()->where('name_key', ArabicText::key($name))->first() ?? Person::query()->create(['name' => $name])
                : null;

            return Account::query()->create([...$input, 'name' => $name, 'person_id' => $person?->id, 'sort' => 100]);
        });

        return (new AccountResource($account, null))->response()->setStatusCode(201);
    }

    public function update(Request $request, Account $account, Balances $balances): AccountResource
    {
        $input = $request->validate(['name' => ['string', 'max:60', 'filled'], 'archived' => ['boolean']]);
        $balance = $balances->of($account->id);
        if (isset($input['name'])) {
            $account->name = trim($input['name']);
        }
        if (isset($input['archived'])) {
            if ($input['archived'] && ! in_array($account->kind, [AccountKind::Wallet, AccountKind::Savings, AccountKind::Person, AccountKind::Jamiya], true)) {
                throw Chart::error('archived', 'cannot_archive');
            }
            if ($input['archived'] && ! $balance->isZero()) {
                throw Chart::error('archived', 'archive_not_empty');
            }
            $account->archived_at = $input['archived'] ? now() : null;
        }
        $account->save();

        return new AccountResource($account, $balance);
    }
}
