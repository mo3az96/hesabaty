<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Models\Price;
use App\Rules\DecimalString;
use App\Support\ArabicText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Prices typed by hand. Automatic ones come later. */
final class PriceController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->merge(['value' => str_replace([',', ' '], '', ArabicText::digits((string) $request->input('value')))]);
        $input = $request->validate(['kind' => ['required', 'in:'.PriceKind::UsdEgp->value], 'value' => ['required', new DecimalString(places: 6), 'not_regex:/^[0.]+$/']]);
        $price = Price::query()->create([...$input, 'source' => 'manual', 'effective_at' => now()]);

        return response()->json(['data' => ['value' => (string) $price->value]], 201);
    }
}
