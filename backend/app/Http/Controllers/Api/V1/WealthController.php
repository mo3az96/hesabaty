<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Wealth\Gold;
use App\Domain\Wealth\JamiyaStatus;
use App\Domain\Wealth\People;
use App\Domain\Wealth\ProfitSplit;
use App\Domain\Wealth\ProjectProfit;
use App\Domain\Wealth\Stake;
use App\Enums\OperationType;
use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Models\Asset;
use App\Models\AssetValuation;
use App\Models\Jamiya;
use App\Models\Operation;
use App\Models\Price;
use Illuminate\Http\JsonResponse;

/** What I own beyond the wallets. */
final class WealthController extends Controller
{
    public function __invoke(Gold $gold, Stake $stake, ProjectProfit $profit, ProfitSplit $split, People $people): JsonResponse
    {
        $today = today()->format('Y-m-d');
        $next = ProjectProfit::next();
        $nextProfit = $profit->for($next);
        $price = Price::query()->where('kind', PriceKind::Gold24)->orderByDesc('effective_at')->orderByDesc('id')->first();

        return response()->json(['data' => [
            'gold' => [...$gold->all(), 'price' => $price ? ['value' => (string) $price->value, 'at' => $price->effective_at->toIso8601String()] : null],
            'project' => [
                'earning' => (string) $stake->earning($today), 'this_year' => (string) $profit->countedSince(today()->startOfYear()->format('Y-m-d')),
                'rate' => ProjectProfit::rate()?->__toString(), 'next_profit' => (string) $nextProfit, 'next_date' => $next,
                'split' => $split->toArray($next, $nextProfit), 'has_profit' => Operation::query()->where('type', OperationType::Profit)->exists(),
                'deposits' => array_map(fn (array $d): array => [...$d, 'amount' => (string) $d['amount']], $stake->deposits(max($today, $next))),
            ],
            'people' => $people->all(),
            'jamiyas' => Jamiya::query()->with('account')->whereRelation('account', 'archived_at', null)->orderBy('id')->get()
                ->map(fn (Jamiya $j): array => (new JamiyaStatus($j, $today))->toArray()),
            'assets' => Asset::query()->whereNull('archived_at')->orderBy('id')->get()->map(function (Asset $asset): array {
                $last = $asset->valuationOn();

                return [
                    'id' => $asset->id, 'name' => $asset->name, 'share_percent' => $asset->share_percent, 'note' => $asset->note,
                    'total_value' => (string) $last?->total_value, 'share_value' => (string) $last?->share_value, 'date' => $last?->date->format('Y-m-d'),
                    'history' => $asset->valuations()->orderByDesc('date')->get()->map(fn (AssetValuation $v): array => [
                        'date' => $v->date->format('Y-m-d'), 'total_value' => (string) $v->total_value, 'share_value' => (string) $v->share_value,
                    ]),
                ];
            }),
        ]]);
    }
}
