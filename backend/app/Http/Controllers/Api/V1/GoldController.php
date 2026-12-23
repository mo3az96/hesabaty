<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Ledger;
use App\Enums\OperationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\GoldRequest;
use App\Models\Operation;
use Illuminate\Http\JsonResponse;

/** A purchase, or gold owned from before. Deleting one is deleting its operation. */
final class GoldController extends Controller
{
    public function __construct(private readonly Ledger $ledger) {}

    public function store(GoldRequest $request): JsonResponse
    {
        return response()->json(['data' => ['id' => $this->ledger->record($request->operation(), $request->boolean('accept_negative'))->id]], 201);
    }

    public function update(GoldRequest $request, Operation $operation): JsonResponse
    {
        abort_unless($operation->type === OperationType::GoldBuy, 404);
        $this->ledger->change($operation, $request->operation($operation->uuid), $request->integer('version'), $request->boolean('accept_negative'));

        return response()->json(['data' => ['id' => $operation->id]]);
    }
}
