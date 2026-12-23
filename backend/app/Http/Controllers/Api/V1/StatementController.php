<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OperationResource;
use App\Models\Account;
use App\Models\Movement;
use App\Models\Operation;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** The latest movements of one account, each with the balance it left. */
final class StatementController extends Controller
{
    private const SHOWN = 100;

    public function __invoke(Account $account): AnonymousResourceCollection
    {
        $rows = Movement::query()->toBase()->where('account_id', $account->id)->orderBy('date')->orderBy('operation_id')->get(['operation_id', 'amount']);
        $balance = BigDecimal::zero();
        $lines = [];
        foreach ($rows as $row) {
            $balance = $balance->plus((string) $row->amount);
            $lines[$row->operation_id] = ['change' => (string) Decimal::money((string) $row->amount), 'balance' => (string) Decimal::money($balance)];
        }
        $lines = array_slice($lines, -self::SHOWN, preserve_keys: true);

        return OperationResource::collection(Operation::query()->with(['movements', 'effects'])->whereKey(array_keys($lines))->orderByDesc('date')->orderByDesc('id')->get())
            ->additional(['lines' => (object) $lines, 'more' => $rows->count() > self::SHOWN]);
    }
}
