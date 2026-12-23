<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Explain;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\OperationSearch;
use App\Http\Controllers\Controller;
use App\Http\Requests\AmountRequest;
use App\Http\Requests\OperationIndexRequest;
use App\Http\Requests\OperationRequest;
use App\Http\Resources\OperationResource;
use App\Models\Operation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

final class OperationController extends Controller
{
    public function __construct(private readonly Ledger $ledger) {}

    public function index(OperationIndexRequest $request, OperationSearch $search): AnonymousResourceCollection
    {
        $query = $search->query($request->validated());

        return OperationResource::collection($query->clone()->with(['movements', 'effects'])->orderByDesc('date')->orderByDesc('id')->paginate(50))
            ->additional(['totals' => $search->totals($query)]);
    }

    public function show(Operation $operation): OperationResource
    {
        return $this->resource($operation);
    }

    public function store(OperationRequest $request): JsonResponse
    {
        $operation = $this->ledger->record($request->operation(), $request->boolean('accept_negative'));

        return $this->resource($operation)->response()->setStatusCode($operation->wasRecentlyCreated ? 201 : 200);
    }

    public function update(OperationRequest $request, Operation $operation): OperationResource
    {
        return $this->resource($this->ledger->change($operation, $request->operation($operation->uuid), $request->integer('version'), $request->boolean('accept_negative')));
    }

    /** Corrects the amount, date or note of an operation that has no form of its own. Everything else about it stays. */
    public function amount(AmountRequest $request, Operation $operation): OperationResource
    {
        $data = $this->ledger->entered($operation)->with($request->safe()->only(['amount', 'date', 'note']));

        return $this->resource($this->ledger->change($operation, $data, $request->integer('version'), $request->boolean('accept_negative')));
    }

    public function destroy(Request $request, Operation $operation): Response
    {
        $request->validate(['version' => ['required', 'integer']]);
        $this->ledger->delete($operation, $request->integer('version'));

        return response()->noContent();
    }

    public function restore(int $operation): OperationResource
    {
        return $this->resource($this->ledger->restore(Operation::withTrashed()->findOrFail($operation)));
    }

    /** What saving would do. `replacing` is the id of the operation being edited. */
    public function preview(OperationRequest $request, Explain $explain): JsonResponse
    {
        $request->validate(['replacing' => ['nullable', 'integer']]);
        $data = $request->operation('preview');
        $replacing = $request->integer('replacing') ?: null;
        $preview = $this->ledger->preview($data, $replacing ? Operation::query()->findOrFail($replacing) : null);

        return response()->json(['data' => [
            'type' => $preview['type']->value,
            'sentence' => $preview['type']->isTransfer() ? $explain->transfer($preview['type'], $data, $preview['movements']) : null,
            'movements' => array_map(fn (array $m): array => [
                'account_id' => $m['account']->id, 'before' => (string) $m['before'], 'change' => (string) $m['change'], 'after' => (string) $m['after'],
            ], $preview['movements']),
            'to_amount' => $preview['settled']['to_amount'] ?? null,
            'rate' => $preview['settled']['rate'] ?? null,
            'warnings' => $preview['warnings'],
        ]]);
    }

    private function resource(Operation $operation): OperationResource
    {
        return new OperationResource($operation->load(['movements', 'effects']));
    }
}
