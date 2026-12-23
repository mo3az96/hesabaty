<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Openings;
use App\Domain\Wealth\ProjectProfit;
use App\Enums\AccountKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\SetupRequest;
use App\Models\Account;
use App\Models\Operation;
use App\Models\Setting;
use App\Support\Decimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** The first-run setup. Every step saves by itself and can be opened again. */
final class SetupController extends Controller
{
    public function show(Openings $openings): JsonResponse
    {
        return response()->json(['data' => [
            'opening_date' => Openings::date(),
            'done' => (bool) Setting::read('setup_done', false),
            'profit_rate' => ProjectProfit::rate()?->__toString(),
            'balances' => (object) $openings->all()->map(fn (Operation $o): string => (string) Decimal::money($o->payload['amount']))->all(),
        ]]);
    }

    public function update(SetupRequest $request, Openings $openings, ProjectProfit $profit): Response
    {
        $input = $request->validated();
        DB::transaction(function () use ($input, $openings, $profit): void {
            if (isset($input['opening_date'])) {
                $openings->moveTo($input['opening_date']);
            }
            if (array_key_exists('profit_rate', $input)) {
                Setting::write('profit_rate', $input['profit_rate']);
            }
            foreach ($input['balances'] ?? [] as $id => $amount) {
                $account = Account::query()->find($id) ?? throw Chart::error("balances.$id", 'account_required');
                if ($account->kind === AccountKind::Jamiya) {
                    // Its opening follows from the instalments paid.
                    throw Chart::error("balances.$id", 'pair_not_allowed');
                }
                try {
                    $openings->set($account, $amount === null ? null : Decimal::money($amount));
                } catch (ValidationException $e) {
                    throw ValidationException::withMessages(["balances.$id" => $e->getMessage()]);
                }
            }
            if ($input['done'] ?? false) {
                $openings->moveTo(Openings::date());
                Setting::write('setup_done', true);
                $profit->run();
            }
        });

        return response()->noContent();
    }
}
