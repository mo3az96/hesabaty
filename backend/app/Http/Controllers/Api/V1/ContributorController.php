<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListItemRequest;
use App\Models\Contributor;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

final class ContributorController extends Controller
{
    public function store(ListItemRequest $request): JsonResponse
    {
        return $this->save($request, new Contributor)->setStatusCode(201);
    }

    public function update(ListItemRequest $request, Contributor $contributor): JsonResponse
    {
        return $this->save($request, $contributor);
    }

    private function save(ListItemRequest $request, Contributor $contributor): JsonResponse
    {
        DB::transaction(function () use ($request, $contributor): void {
            $contributor->fill($request->columns(['name', 'amount', 'is_me']))->save();
            if ($contributor->is_me) {
                Contributor::query()->whereKeyNot($contributor->id)->update(['is_me' => false]);
            }
        });

        return response()->json(['data' => ['id' => $contributor->id]]);
    }
}
