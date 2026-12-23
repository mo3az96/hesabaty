<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\Openings;
use App\Domain\Ledger\OperationData;
use App\Enums\AccountKind;
use App\Enums\OperationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\PersonAccountRequest;
use App\Models\Account;
use App\Models\Operation;
use App\Models\Person;
use App\Support\ArabicText;
use App\Support\Decimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/** A loan, or a current account with someone, opened together with the money it starts with. */
final class PersonAccountController extends Controller
{
    public function __construct(private readonly Ledger $ledger, private readonly Openings $openings) {}

    public function store(PersonAccountRequest $request): JsonResponse
    {
        $input = $request->validated();
        $account = DB::transaction(function () use ($input, $request): Account {
            $chart = Chart::locked();
            // Sent twice: the first one did it.
            $done = Operation::withTrashed()->where('uuid', strtolower($input['uuid']))->first();
            if ($done !== null) {
                return $chart->account(($input['i_owe'] ?? false) || $done->type === OperationType::Opening ? $done->payload['account_id'] : $done->payload['to_account_id']);
            }

            $name = trim($input['name']);
            $loan = (bool) $input['is_loan'];
            $account = Account::query()->create([
                'kind' => AccountKind::Person, 'currency' => $input['currency'], 'sort' => 100, 'is_loan' => $loan, 'due_date' => $input['due_date'] ?? null,
                'name' => $this->freeName($name, $input['currency'], $loan),
                'person_id' => (Person::query()->where('name_key', ArabicText::key($name))->first() ?? Person::query()->create(['name' => $name]))->id,
            ]);
            if (! isset($input['amount'])) {
                return $account;
            }

            $amount = Decimal::money($input['amount']);
            $owed = $input['i_owe'] ?? false;
            if (! isset($input['account_id'])) {
                $this->openings->set($account, $owed ? $amount->negated() : $amount, $input['uuid']);

                return $account;
            }
            if ($chart->account((int) $input['account_id'])->currency !== $account->currency) {
                throw Chart::error('account_id', 'same_currency');
            }
            [$from, $to] = $owed ? [$account->id, $input['account_id']] : [$input['account_id'], $account->id];
            $this->ledger->record(OperationData::from([
                'uuid' => $input['uuid'], 'type' => OperationType::Transfer, 'date' => $input['date'], 'amount' => $amount, 'account_id' => $from, 'to_account_id' => $to,
            ]), $request->boolean('accept_negative'));

            return $account;
        });

        return response()->json(['data' => ['id' => $account->id]], 201);
    }

    public function update(PersonAccountRequest $request, Account $account): JsonResponse
    {
        abort_unless($account->kind === AccountKind::Person, 404);
        $input = $request->validated();
        $name = trim($input['name']);
        if ($this->isTaken($name, $account->currency, $account->id)) {
            throw Chart::error('name', 'name_taken');
        }
        $account->update(['name' => $name, 'is_loan' => $input['is_loan'], 'due_date' => $input['due_date'] ?? null]);

        return response()->json(['data' => ['id' => $account->id]]);
    }

    /** The same person can have several loans; each needs a name to tell it apart in a transfer. */
    private function freeName(string $name, string $currency, bool $loan): string
    {
        if (! $this->isTaken($name, $currency)) {
            return $name;
        }
        if (! $loan) {
            throw Chart::error('name', 'name_taken');
        }
        $base = __('ledger.loan_of', ['name' => $name]);
        for ($i = 2, $try = $base; $this->isTaken($try, $currency); $i++) {
            $try = "$base $i";
        }

        return $try;
    }

    private function isTaken(string $name, string $currency, ?int $except = null): bool
    {
        return Account::query()->where('kind', AccountKind::Person)->where('currency', $currency)->whereKeyNot($except ?? 0)->get()
            ->contains(fn (Account $a): bool => ArabicText::key($a->name) === ArabicText::key($name));
    }
}
