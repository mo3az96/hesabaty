<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Months;
use App\Domain\Month\Payday;
use App\Http\Controllers\Controller;
use App\Http\Requests\PaydayRequest;
use App\Models\Contributor;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

final class PaydayController extends Controller
{
    public function __construct(private readonly Payday $payday) {}

    /** What the form starts with. */
    public function show(Months $months): JsonResponse
    {
        $current = $months->on(today()->format('Y-m-d'));
        $me = Contributor::me();

        return response()->json(['data' => ['salary' => $this->payday->lastSalary(), 'contribution' => $me ? (string) $me->amount : null,
            // Not when a month was started by hand a few days ago and the salary only follows now.
            'start_month' => $current === null || $current->start_date->diffInDays(today()) > 15,
        ]]);
    }

    public function store(PaydayRequest $request): Response
    {
        $this->payday->save($request->validated(), $request->boolean('accept_negative'), $request->boolean('accept_second_salary'));

        return response()->noContent();
    }

    public function preview(PaydayRequest $request): JsonResponse
    {
        $after = $this->payday->preview($request->validated());

        return response()->json(['data' => collect($after)->map(fn (BigDecimal $balance, int $id): array => ['account_id' => $id, 'after' => (string) $balance])->values()]);
    }
}
