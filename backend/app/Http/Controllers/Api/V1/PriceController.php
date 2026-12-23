<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Prices\Prices;
use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Rules\DecimalString;
use App\Support\ArabicText;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class PriceController extends Controller
{
    public function __construct(private readonly Prices $prices) {}

    public function index(): JsonResponse
    {
        return response()->json(['data' => [
            'usd' => $this->describe(PriceKind::UsdEgp),
            'gold' => [...$this->describe(PriceKind::Gold24), 'value_21' => Prices::last(PriceKind::Gold24)?->value->multipliedBy(21)->dividedBy(24, Decimal::MONEY, RoundingMode::HalfUp)->__toString(),
                'gap' => Prices::localGap(), 'gap_is_old' => Prices::gapIsOld()],
        ]]);
    }

    /** The dollar is fixed at what I enter. Gold is a shop's price to follow from now on, unless I ask for it to be fixed. */
    public function store(Request $request): JsonResponse
    {
        $request->merge(['value' => str_replace([',', ' '], '', ArabicText::digits((string) $request->input('value')))]);
        $input = $request->validate(['kind' => ['required', Rule::enum(PriceKind::class)], 'value' => ['required', new DecimalString(places: 6), 'not_regex:/^[0.]+$/'],
            // Shops quote 21k as often as 24k.
            'karat' => ['integer', 'in:21,24'],
            'fixed' => ['boolean'],
        ]);
        $value = Decimal::round($input['value'], Decimal::RATE);
        $kind = PriceKind::from($input['kind']);
        if ($kind === PriceKind::Gold24 && (int) ($input['karat'] ?? 24) === 21) {
            $value = Decimal::quotient($value->multipliedBy(24), BigDecimal::of(21), Decimal::RATE);
        }
        $price = $kind === PriceKind::UsdEgp || ($input['fixed'] ?? false) ? $this->prices->fix($kind, $value) : $this->prices->calibrate($value);

        return response()->json(['data' => ['value' => (string) $price->value]], 201);
    }

    public function automatic(Request $request): JsonResponse
    {
        $this->prices->automatic($this->kind($request));

        return $this->index();
    }

    public function confirm(Request $request): JsonResponse
    {
        $this->prices->confirm($this->kind($request));

        return $this->index();
    }

    public function refresh(): JsonResponse
    {
        $this->prices->update();

        return $this->index();
    }

    private function kind(Request $request): PriceKind
    {
        return PriceKind::from($request->validate(['kind' => ['required', Rule::enum(PriceKind::class)]])['kind']);
    }

    /** @return array<string, mixed> */
    private function describe(PriceKind $kind): array
    {
        $last = Prices::last($kind);

        return [
            'value' => $last?->value->__toString(), 'at' => $last?->effective_at->toIso8601String(), 'source' => $last?->source,
            'fixed' => Prices::isFixed($kind), 'stale' => Prices::isStale($kind), 'pending' => Prices::pending($kind), 'history' => Prices::history($kind),
        ];
    }
}
