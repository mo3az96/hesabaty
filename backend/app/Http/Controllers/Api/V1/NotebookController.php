<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\Ledger;
use App\Http\Controllers\Controller;
use App\Http\Resources\LineResource;
use App\Models\Line;
use App\Models\Person;
use App\Support\Decimal;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The home screen: one month of both ledgers. The phone adds up what the month's lines come to, with its own waiting lines. */
final class NotebookController extends Controller
{
    private const MOST_SUGGESTIONS = 300;

    public function __invoke(Request $request): JsonResponse
    {
        $month = $request->validate(['month' => ['required', 'date_format:Y-m', 'after_or_equal:2000-01']])['month'];
        $start = CarbonImmutable::createFromFormat('!Y-m', $month) ?: abort(404);
        $first = Line::query()->min('date');

        // One moment for all of it, or the balances could disagree with the lines.
        $data = DB::transaction(fn (): array => [
            'month' => $month,
            'first_month' => $first === null ? null : substr((string) $first, 0, 7),
            'balances' => $this->sums(),
            'carried' => $this->sums(before: $start),
            'lines' => LineResource::collection(Line::query()->whereBetween('date', [$start->format('Y-m-d'), $start->endOfMonth()->format('Y-m-d')])
                ->orderByDesc('date')->orderByDesc('id')->get()),
            'people' => Person::query()->orderBy('id')->get(['id', 'name', 'archived']),
            'descriptions' => $this->descriptions(),
        ]);

        return response()->json(['data' => $data]);
    }

    /** @return array<string, string> by ledger */
    private function sums(?CarbonImmutable $before = null): array
    {
        $sums = Line::query()->when($before, fn ($query) => $query->where('date', '<', $before?->format('Y-m-d')))
            ->groupBy('ledger')->selectRaw('ledger, SUM(amount) AS total')->toBase()->pluck('total', 'ledger');

        return collect(Ledger::cases())->mapWithKeys(fn (Ledger $l): array => [$l->value => (string) Decimal::money($sums[$l->value] ?? '0')])->all();
    }

    /** @return array<string, list<string>> what was written before in each ledger, the latest first */
    private function descriptions(): array
    {
        return collect(Ledger::cases())->mapWithKeys(fn (Ledger $l): array => [
            $l->value => Line::query()->where('ledger', $l)->where('is_drawer', false)->groupBy('description')->orderByRaw('MAX(id) DESC')
                ->limit(self::MOST_SUGGESTIONS)->pluck('description')->all(),
        ])->all();
    }
}
