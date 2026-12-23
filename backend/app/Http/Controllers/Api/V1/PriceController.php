<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Models\Price;
use App\Rules\DecimalString;
use App\Support\ArabicText;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Prices typed by hand. Automatic ones come later. */
final class PriceController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->merge(['value' => str_replace([',', ' '], '', ArabicText::digits((string) $request->input('value')))]);
        $input = $request->validate(['kind' => ['required', Rule::enum(PriceKind::class)], 'value' => ['required', new DecimalString(places: 6), 'not_regex:/^[0.]+$/'],
            // Shops quote 21k as often as 24k.
            'karat' => ['integer', 'in:21,24'],
        ]);
        $value = Decimal::round($input['value'], Decimal::RATE);
        if ($input['kind'] === PriceKind::Gold24->value && ($input['karat'] ?? 24) === 21) {
            $value = Decimal::quotient($value->multipliedBy(24), BigDecimal::of(21), Decimal::RATE);
        }
        $price = Price::query()->create(['kind' => $input['kind'], 'value' => $value, 'source' => 'manual', 'effective_at' => now()]);

        return response()->json(['data' => ['value' => (string) $price->value]], 201);
    }
}
