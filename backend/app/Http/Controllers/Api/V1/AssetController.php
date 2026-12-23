<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Http\Controllers\Controller;
use App\Http\Requests\AssetRequest;
use App\Models\Asset;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Land and similar. A new value is added to its history; one given for the same day replaces it. */
final class AssetController extends Controller
{
    public function store(AssetRequest $request): JsonResponse
    {
        return response()->json(['data' => ['id' => $this->save($request, new Asset)->id]], 201);
    }

    public function update(AssetRequest $request, Asset $asset): JsonResponse
    {
        return response()->json(['data' => ['id' => $this->save($request, $asset)->id]]);
    }

    public function destroy(Asset $asset): Response
    {
        $asset->update(['archived_at' => now()]);

        return response()->noContent();
    }

    /** Takes back a valuation entered by mistake. The last one has to stay: an asset is nothing without a value. */
    public function forget(Asset $asset, string $date): Response
    {
        if ($asset->valuations()->count() < 2) {
            throw Chart::error('date', 'last_valuation');
        }
        $asset->valuations()->where('date', $date)->delete();

        return response()->noContent();
    }

    private function save(AssetRequest $request, Asset $asset): Asset
    {
        return DB::transaction(function () use ($request, $asset): Asset {
            $asset->fill($request->safe()->only(['name', 'share_percent', 'note']))->save();
            $total = Decimal::money($request->validated('total_value'));
            $share = $total->multipliedBy(BigDecimal::of($request->validated('share_percent')))->dividedBy(100, Decimal::MONEY, RoundingMode::HalfUp);
            $asset->valuations()->updateOrCreate(['date' => $request->validated('date')], ['total_value' => $total, 'share_value' => $share]);

            return $asset;
        });
    }
}
