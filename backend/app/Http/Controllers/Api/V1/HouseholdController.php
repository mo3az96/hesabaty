<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Household\Household;
use App\Domain\Household\Week;
use App\Domain\Household\Weeks;
use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Months;
use App\Http\Controllers\Controller;
use App\Http\Requests\WeekRequest;
use App\Models\Account;
use App\Models\HouseWeek;
use App\Models\Month;
use App\Support\Decimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class HouseholdController extends Controller
{
    public function __construct(private readonly Household $household) {}

    public function show(Request $request, Months $months, Weeks $weeks, Balances $balances): JsonResponse
    {
        $request->validate(['month' => ['nullable', 'integer']]);
        $month = $request->filled('month') ? Month::query()->findOrFail($request->integer('month')) : $months->on(today()->format('Y-m-d'));
        $balance = fn (string $key): string => (string) $balances->of(Account::query()->where('system_key', $key)->firstOrFail()->id);
        $common = [
            'weekly_budget' => Weeks::budget()?->__toString(),
            'drawer' => $balance(Account::HOUSE_DRAWER), 'week' => $balance(Account::HOUSE_WEEK), 'loan' => $balance(Account::FUND_LOAN),
        ];
        if ($month === null) {
            return response()->json(['data' => [...$common, 'month' => null, 'weeks' => [], 'plan' => null, 'contributions' => []]]);
        }

        $all = $weeks->of($month);
        $plan = $this->household->plan($month, $all);
        $start = $month->start_date->format('Y-m-d');

        return response()->json(['data' => [
            ...$common,
            'month' => [
                'id' => $month->id, 'label' => $month->label, 'start_date' => $start,
                'previous' => Month::query()->where('start_date', '<', $start)->orderByDesc('start_date')->value('id'),
                'next' => Month::query()->where('start_date', '>', $start)->where('start_date', '<=', today()->format('Y-m-d'))->orderBy('start_date')->value('id'),
            ],
            'weeks' => array_map(fn (Week $week): array => $week->toArray(), $all),
            'plan' => $plan ? array_map('strval', $plan) : null,
            'contributions' => array_map(fn (array $row): array => [
                'id' => $row['contributor']->id, 'name' => $row['contributor']->name, 'is_me' => $row['contributor']->is_me,
                'amount' => (string) $row['contributor']->amount, 'received' => (string) $row['received'],
            ], $this->household->contributions($month)),
        ]]);
    }

    /** The budget of one week: the full amount, its share of a short week, or an amount of its own. */
    public function budget(WeekRequest $request, string $start): Response
    {
        $week = $this->household->week($start);
        $mode = $request->validate(['mode' => ['required', 'in:full,prorated,custom']])['mode'];
        HouseWeek::query()->updateOrCreate(['start_date' => $week->start], ['mode' => $mode, 'budget' => $mode === 'custom' ? $request->validated('amount') : null]);

        return response()->noContent();
    }

    public function start(WeekRequest $request, string $start): Response
    {
        $request->validate(['uuid' => ['required', 'uuid'], 'return_leftover' => ['boolean'], 'accept_negative' => ['boolean']]);
        $this->household->startWeek(
            $request->string('uuid')->toString(), $this->household->week($start), Decimal::money($request->validated('amount')),
            $request->boolean('return_leftover'), $request->boolean('accept_negative'),
        );

        return response()->noContent();
    }
}
