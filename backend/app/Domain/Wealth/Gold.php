<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Domain\Ledger\GoldRules;
use App\Enums\PriceKind;
use App\Models\GoldLot;
use App\Models\GoldPiece;
use App\Models\GoldSale;
use App\Models\Price;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** The gold still held, lot by lot, at the current price. */
final class Gold
{
    /** @return array{lots: list<array<string, mixed>>, total: array<string, string|null>, sales: list<array<string, mixed>>} */
    public function all(): array
    {
        $lots = $this->lots();
        $sum = fn (string $key): BigDecimal => array_reduce($lots, fn (BigDecimal $total, array $lot): BigDecimal => $total->plus($lot[$key] ?? 0), Decimal::money(0));
        $priced = $lots !== [] && $lots[0]['value'] !== null;

        return [
            'lots' => $lots,
            'total' => ['cost' => (string) $sum('cost'), 'value' => $priced ? (string) $sum('value') : null, 'gain' => $priced ? (string) $sum('gain') : null, 'fine' => (string) $sum('fine')->toScale(Decimal::WEIGHT, RoundingMode::HalfUp)],
            'sales' => $this->sales(),
        ];
    }

    /** @return list<array<string, mixed>> what was sold, and what it gained over its cost */
    private function sales(): array
    {
        return array_values(GoldSale::query()->toBase()->groupBy('operation_id', 'date')->orderByDesc('date')->orderByDesc('operation_id')
            ->selectRaw('operation_id, date, SUM(weight) AS weight, SUM(cost) AS cost, SUM(proceeds) AS proceeds')->get()
            ->map(fn (object $s): array => [
                'operation_id' => $s->operation_id, 'date' => $s->date, 'weight' => (string) $s->weight,
                'proceeds' => (string) $s->proceeds, 'gain' => (string) BigDecimal::of((string) $s->proceeds)->minus((string) $s->cost),
            ])->all());
    }

    /** @return list<array<string, mixed>> */
    private function lots(): array
    {
        $price = Price::latestOf(PriceKind::Gold24);

        return array_values(GoldLot::query()->with(['pieces.sales', 'operation'])->orderByDesc('date')->orderByDesc('id')->get()
            ->map(function (GoldLot $lot) use ($price): array {
                $cost = $lot->pieces->reduce(fn (BigDecimal $sum, GoldPiece $p): BigDecimal => $sum->plus(GoldRules::costLeft($p)), Decimal::money(0));
                $fine = $lot->pieces->reduce(fn (BigDecimal $sum, GoldPiece $p): BigDecimal => $sum->plus(GoldRules::weightLeft($p)->multipliedBy($p->karat)), BigDecimal::zero());
                $value = $price === null ? null : Decimal::money($fine->multipliedBy($price)->dividedBy(24, 10, RoundingMode::HalfUp));

                return [
                    'operation_id' => $lot->operation_id, 'version' => $lot->operation->version, 'date' => $lot->date->format('Y-m-d'),
                    'storage_place' => $lot->storage_place, 'account_id' => $lot->operation->payload['account_id'] ?? null, 'opening' => ! isset($lot->operation->payload['account_id']),
                    'fine' => (string) $fine->dividedBy(24, 6, RoundingMode::HalfUp), 'cost' => (string) $cost, 'value' => $value?->__toString(), 'gain' => $value?->minus($cost)->__toString(),
                    'sold' => $lot->pieces->contains(fn (GoldPiece $p): bool => $p->sales->isNotEmpty()),
                    'pieces' => $lot->pieces->map(fn (GoldPiece $p): array => [
                        'id' => $p->id, 'karat' => $p->karat, 'weight' => (string) $p->weight, 'left' => (string) GoldRules::weightLeft($p), 'description' => $p->description,
                    ])->all(),
                ];
            })->filter(fn (array $lot): bool => array_filter($lot['pieces'], fn (array $p): bool => BigDecimal::of($p['left'])->isPositive()) !== [])->all());
    }
}
