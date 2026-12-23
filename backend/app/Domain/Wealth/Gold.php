<?php

declare(strict_types=1);

namespace App\Domain\Wealth;

use App\Domain\Ledger\GoldRules;
use App\Enums\PriceKind;
use App\Models\GoldLot;
use App\Models\GoldPiece;
use App\Models\Price;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/** The gold still held, lot by lot, at the current price. */
final class Gold
{
    /** @return list<array<string, mixed>> */
    public function lots(): array
    {
        $price = Price::latestOf(PriceKind::Gold24);

        return array_values(GoldLot::query()->with(['pieces.sales', 'operation'])->orderByDesc('date')->orderByDesc('id')->get()
            ->map(function (GoldLot $lot) use ($price): array {
                $cost = $lot->pieces->reduce(fn (BigDecimal $sum, GoldPiece $p): BigDecimal => $sum->plus(GoldRules::costLeft($p)), Decimal::money(0));
                $fine = $lot->pieces->reduce(fn (BigDecimal $sum, GoldPiece $p): BigDecimal => $sum->plus(GoldRules::weightLeft($p)->multipliedBy($p->karat)), BigDecimal::zero());
                $value = $price === null ? null : Decimal::money($fine->multipliedBy($price)->dividedBy(24, 10, RoundingMode::HalfUp));

                return [
                    'operation_id' => $lot->operation_id, 'version' => $lot->operation->version, 'date' => $lot->date->format('Y-m-d'),
                    'storage_place' => $lot->storage_place, 'opening' => ! isset($lot->operation->payload['account_id']),
                    'cost' => (string) $cost, 'value' => $value?->__toString(), 'gain' => $value?->minus($cost)->__toString(),
                    'pieces' => $lot->pieces->map(fn (GoldPiece $p): array => [
                        'id' => $p->id, 'karat' => $p->karat, 'weight' => (string) $p->weight, 'left' => (string) GoldRules::weightLeft($p), 'description' => $p->description,
                    ])->all(),
                ];
            })->filter(fn (array $lot): bool => array_filter($lot['pieces'], fn (array $p): bool => BigDecimal::of($p['left'])->isPositive()) !== [])->all());
    }
}
