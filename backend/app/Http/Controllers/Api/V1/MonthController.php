<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Months;
use App\Http\Controllers\Controller;
use App\Models\Month;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Operations find their month by date, so moving or removing a start date needs no other change. */
final class MonthController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Month::query()->orderByDesc('start_date')->get()->map(fn (Month $m): array => $this->row($m))]);
    }

    public function store(Request $request, Months $months): JsonResponse
    {
        return response()->json(['data' => $this->row($months->start($this->date($request)))], 201);
    }

    public function update(Request $request, Month $month): JsonResponse
    {
        $date = $this->date($request);
        if (Month::query()->where('start_date', $date)->whereKeyNot($month->id)->exists()) {
            throw Chart::error('start_date', 'month_taken');
        }
        $month->update(['start_date' => $date, 'label' => Months::label($date)]);

        return response()->json(['data' => $this->row($month)]);
    }

    public function destroy(Month $month): Response
    {
        $month->delete();

        return response()->noContent();
    }

    private function date(Request $request): string
    {
        // The first month may be set up a little before it begins.
        return $request->validate(['start_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.today()->addMonth()->format('Y-m-d')]])['start_date'];
    }

    /** @return array{id: int, label: string, start_date: string} */
    private function row(Month $month): array
    {
        return ['id' => $month->id, 'label' => $month->label, 'start_date' => $month->start_date->format('Y-m-d')];
    }
}
