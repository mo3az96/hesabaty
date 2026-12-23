<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Months;
use App\Domain\Ledger\NetWorth;
use App\Domain\Ledger\Totals;
use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use Illuminate\Http\JsonResponse;

/** What the home screen opens with. */
final class SummaryController extends Controller
{
    public function __invoke(Balances $balances, NetWorth $worth, Months $months, Totals $totals): JsonResponse
    {
        $all = $balances->all();
        $month = $months->on(today()->format('Y-m-d'));
        $net = $worth->at();

        return response()->json(['data' => [
            'accounts' => Account::query()->whereNull('archived_at')->orderBy('sort')->orderBy('id')->get()
                ->map(fn (Account $account): AccountResource => new AccountResource($account, $all[$account->id] ?? null)),
            'month' => $month ? [
                'id' => $month->id, 'label' => $month->label, 'start_date' => $month->start_date->format('Y-m-d'),
                ...array_map('strval', $totals->of($month)),
            ] : null,
            'net_worth' => ['total' => (string) $net['total'], 'lines' => array_map('strval', $net['lines']), 'missing_prices' => $net['missing_prices']],
        ]]);
    }
}
