<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListItemRequest;
use App\Models\FixedItem;
use Illuminate\Http\JsonResponse;

final class FixedItemController extends Controller
{
    private const COLUMNS = ['name', 'amount', 'category_id', 'person_id', 'account_id', 'fed_by_profit', 'last_month'];

    public function store(ListItemRequest $request): JsonResponse
    {
        return response()->json(['data' => ['id' => FixedItem::query()->create($request->columns(self::COLUMNS))->id]], 201);
    }

    public function update(ListItemRequest $request, FixedItem $fixedItem): JsonResponse
    {
        $fixedItem->update($request->columns(self::COLUMNS));

        return response()->json(['data' => ['id' => $fixedItem->id]]);
    }
}
