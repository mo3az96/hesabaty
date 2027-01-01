<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Prices\Prices;
use App\Enums\HoldingType;
use App\Enums\Ledger;
use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\HoldingRequest;
use App\Models\Holding;
use App\Models\Line;
use App\Models\Price;
use App\Models\Setting;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class HoldingController extends Controller
{
    private const CASH_COUNTS = 'zakat_cash';

    private const NISAB_GRAMS = 85;

    public function index(): JsonResponse
    {
        $prices = Price::query()->get()->keyBy(fn (Price $p): string => $p->kind->value);
        $price = fn (?PriceKind $kind): ?Price => $kind === null ? null : $prices->get($kind->value);
        $gold = $price(PriceKind::Gold)?->value;

        return response()->json(['data' => [
            // House money is never part of what I own.
            'cash' => (string) Decimal::money(Line::query()->where('ledger', Ledger::Me)->toBase()->selectRaw('SUM(amount) AS total')->value('total') ?? '0'),
            'cash_counts' => (bool) Setting::read(self::CASH_COUNTS, true),
            'holdings' => Holding::query()->orderBy('sort')->orderBy('id')->get()->map(fn (Holding $h): array => $this->describe($h, $price($h->type->price())))->all(),
            'nisab' => $gold === null ? null : (string) Decimal::money($gold->multipliedBy(self::NISAB_GRAMS)),
            'spent' => $this->spent(),
        ]]);
    }

    public function store(HoldingRequest $request, Prices $prices): JsonResponse
    {
        $input = $request->safe()->except('rate');
        $type = HoldingType::from($input['type']);
        $holding = Holding::query()->create([
            // Cash, dollars and gold count; about the rest a scholar should be asked.
            'counts_for_zakat' => $type !== HoldingType::Amount, 'sort' => (int) Holding::query()->max('sort') + 1, 'updated_on' => today(), ...$input,
        ]);
        $this->setRate($request, $holding, $prices);
        $kind = $type->price();
        if ($kind !== null && Price::of($kind) === null) {
            // The first one of its kind does not wait for the daily run.
            $prices->updateIfDue();
        }

        return response()->json(['data' => ['id' => $holding->id]], 201);
    }

    public function update(HoldingRequest $request, Holding $holding, Prices $prices): Response
    {
        DB::transaction(function () use ($request, $holding, $prices): void {
            $input = $request->safe()->except('rate');
            $holding->update([...$input, ...($request->has('quantity') ? ['updated_on' => today()] : [])]);
            $this->setRate($request, $holding, $prices);
        });

        return response()->noContent();
    }

    public function destroy(Holding $holding): Response
    {
        $holding->delete();

        return response()->noContent();
    }

    public function order(Request $request): Response
    {
        $ids = $request->validate(['ids' => ['required', 'array'], 'ids.*' => ['integer']])['ids'];
        DB::transaction(function () use ($ids): void {
            foreach ($ids as $i => $id) {
                Holding::query()->whereKey($id)->update(['sort' => $i + 1]);
            }
        });

        return response()->noContent();
    }

    public function cash(Request $request): Response
    {
        Setting::write(self::CASH_COUNTS, $request->validate(['counts' => ['required', 'boolean']])['counts']);

        return response()->noContent();
    }

    public function automatic(Request $request, Prices $prices): Response
    {
        $prices->automatic(PriceKind::from($request->validate(['kind' => ['required', Rule::enum(PriceKind::class)]])['kind']));

        return response()->noContent();
    }

    /** Gold is priced per gram of 24k, whatever the karat it was typed for. */
    private function setRate(HoldingRequest $request, Holding $holding, Prices $prices): void
    {
        $kind = $holding->type->price();
        if ($kind === null || ! $request->has('rate')) {
            return;
        }
        $rate = BigDecimal::of($request->validated('rate'));
        $prices->fix($kind, $holding->karat === null ? $rate : Decimal::quotient($rate->multipliedBy(24), BigDecimal::of($holding->karat), Decimal::RATE));
    }

    /** @return array<string, mixed> */
    private function describe(Holding $holding, ?Price $price): array
    {
        // Worked out with the rate on screen, so that the multiplication can be checked by eye.
        $rate = $price === null ? null : Decimal::quotient($price->value->multipliedBy($holding->karat ?? 24), BigDecimal::of(24));
        $value = $holding->type === HoldingType::Amount ? Decimal::money($holding->quantity) : ($rate === null ? null : Decimal::product($holding->quantity, $rate));

        return [
            'id' => $holding->id, 'name' => $holding->name, 'type' => $holding->type->value, 'quantity' => (string) $holding->quantity, 'karat' => $holding->karat,
            'counts_for_zakat' => $holding->counts_for_zakat, 'sort' => $holding->sort, 'updated_on' => $holding->updated_on->format('Y-m-d'),
            'value' => $value?->__toString(),
            'price' => $price === null ? null : ['rate' => (string) $rate, 'fixed' => $price->fixed, 'source' => $price->source, 'on' => $price->priced_at->format('Y-m-d')],
        ];
    }

    /** @return array<string, array<string, string>> spending by ledger and month; what went to the drawer is not spending */
    private function spent(): array
    {
        $rows = Line::query()->where('is_drawer', false)->where('amount', '<', 0)->groupByRaw("ledger, DATE_FORMAT(date, '%Y-%m')")
            ->selectRaw("ledger, DATE_FORMAT(date, '%Y-%m') AS month, -SUM(amount) AS total")->toBase()->get();

        return collect(Ledger::cases())->mapWithKeys(fn (Ledger $l): array => [
            $l->value => $rows->where('ledger', $l->value)->mapWithKeys(fn (object $r): array => [(string) $r->month => (string) $r->total])->all(),
        ])->all();
    }
}
