<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Household\Week;
use App\Domain\Household\Weeks;
use App\Domain\Ledger\Months;
use App\Domain\Reports\MonthReport;
use App\Domain\Reports\WorthHistory;
use App\Enums\Scope;
use App\Http\Controllers\Controller;
use App\Models\Month;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class ReportController extends Controller
{
    public function month(Request $request, Months $months, MonthReport $report, Weeks $weeks): JsonResponse
    {
        $request->validate(['month' => ['nullable', 'integer'], 'scope' => ['required', Rule::enum(Scope::class)]]);
        $scope = Scope::from($request->string('scope')->toString());
        $month = $request->filled('month') ? Month::query()->findOrFail($request->integer('month')) : $months->on(today()->format('Y-m-d'));
        if ($month === null) {
            return response()->json(['data' => null]);
        }

        return response()->json(['data' => [
            'month' => [...$months->describe($month), 'end_date' => $months->lastDay($month)],
            ...$report->of($month, $scope),
            'weeks' => $scope === Scope::Household ? array_map(fn (Week $w): array => $w->toArray(), $weeks->of($month)) : [],
        ]]);
    }

    public function worth(WorthHistory $history): JsonResponse
    {
        return response()->json(['data' => $history->all()]);
    }
}
