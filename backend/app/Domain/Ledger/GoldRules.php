<?php

declare(strict_types=1);

namespace App\Domain\Ledger;

use App\Enums\OperationType as T;
use App\Models\GoldPiece;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

final class GoldRules
{
    /** A purchase. Without a wallet it is gold I already had: it has a cost but takes nothing from anywhere. */
    public function buy(OperationData $data, Chart $chart): Draft
    {
        $draft = new Draft(T::GoldBuy);
        $cost = OperationRules::positive($data->amount);
        if ($data->account_id !== null) {
            $draft->move(OperationRules::egpWallet($chart->account($data->account_id)), $cost->negated());
        }
        if ($data->pieces === []) {
            throw Chart::error('pieces', 'pieces_required');
        }

        $pieces = array_map(function (array $piece): array {
            $weight = Decimal::round($piece['weight'], Decimal::WEIGHT);
            if (! $weight->isPositive() || $piece['karat'] < 1 || $piece['karat'] > 24) {
                throw Chart::error('pieces', 'piece_invalid');
            }

            return ['karat' => (int) $piece['karat'], 'weight' => $weight, 'description' => $piece['description'] ?? null];
        }, $data->pieces);

        $draft->lot = ['storage_place' => $data->storage_place, 'cost' => $cost, 'pieces' => $this->allocate($cost, $pieces)];

        return $draft;
    }

    public function sell(OperationData $data, Chart $chart): Draft
    {
        $draft = new Draft(T::GoldSell);
        $total = OperationRules::positive($data->amount);
        $draft->move(OperationRules::egpWallet($chart->account($data->account_id)), $total);
        if ($data->sold === [] || count(array_unique(array_column($data->sold, 'piece_id'))) !== count($data->sold)) {
            throw Chart::error('sold', 'pieces_required');
        }

        $sales = [];
        foreach ($data->sold as $line) {
            $piece = GoldPiece::query()->with(['sales', 'lot'])->find($line['piece_id']) ?? throw Chart::error('sold', 'piece_gone');
            if ($piece->lot->date->format('Y-m-d') > $data->date) {
                throw Chart::error('date', 'sold_before_bought');
            }
            $weight = Decimal::round($line['weight'], Decimal::WEIGHT);
            $left = self::weightLeft($piece);
            if (! $weight->isPositive() || $weight->isGreaterThan($left)) {
                throw Chart::error('sold', 'piece_too_light', ['weight' => (string) $left]);
            }
            // The last of a piece takes whatever cost is left, so nothing is lost to rounding.
            $cost = $weight->isEqualTo($left)
                ? self::costLeft($piece)
                : Decimal::money($piece->cost->multipliedBy($weight)->dividedBy($piece->weight, 10, RoundingMode::HalfUp));
            $sales[] = ['gold_piece_id' => $piece->id, 'weight' => $weight, 'cost' => $cost, 'fine' => $weight->multipliedBy($piece->karat)];
        }
        foreach ($this->shares($total, array_column($sales, 'fine')) as $i => $share) {
            $draft->goldSales[] = ['gold_piece_id' => $sales[$i]['gold_piece_id'], 'weight' => $sales[$i]['weight'], 'cost' => $sales[$i]['cost'], 'proceeds' => $share];
        }

        return $draft;
    }

    public static function weightLeft(GoldPiece $piece): BigDecimal
    {
        return $piece->sales->reduce(fn (BigDecimal $left, $sale): BigDecimal => $left->minus($sale->weight), $piece->weight);
    }

    public static function costLeft(GoldPiece $piece): BigDecimal
    {
        return $piece->sales->reduce(fn (BigDecimal $left, $sale): BigDecimal => $left->minus($sale->cost), $piece->cost);
    }

    /**
     * @param  non-empty-list<array{karat: int, weight: BigDecimal, description: string|null}>  $pieces
     * @return list<array{karat: int, weight: BigDecimal, description: string|null, cost: BigDecimal}>
     */
    private function allocate(BigDecimal $cost, array $pieces): array
    {
        $shares = $this->shares($cost, array_map(fn (array $p): BigDecimal => $p['weight']->multipliedBy($p['karat']), $pieces));

        return array_map(fn (array $piece, BigDecimal $share): array => [...$piece, 'cost' => $share], $pieces, $shares);
    }

    /**
     * Splits an amount by weight. The last part takes the remainder, so the parts always add up.
     *
     * @param  list<BigDecimal>  $weights
     * @return list<BigDecimal>
     */
    private function shares(BigDecimal $amount, array $weights): array
    {
        $all = array_reduce($weights, fn (BigDecimal $sum, BigDecimal $w): BigDecimal => $sum->plus($w), BigDecimal::zero());
        $seen = BigDecimal::zero();
        $given = BigDecimal::zero();
        $shares = [];
        foreach ($weights as $weight) {
            $seen = $seen->plus($weight);
            $upTo = Decimal::quotient($amount->multipliedBy($seen), $all);
            $shares[] = $upTo->minus($given);
            $given = $upTo;
        }

        return $shares;
    }
}
