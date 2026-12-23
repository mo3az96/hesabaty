<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Habits;
use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Models\Category;
use App\Models\Person;
use App\Models\Price;
use Illuminate\Http\JsonResponse;

/** What every form needs: accounts with balances, the lists, and the user's habits. */
final class BootstrapController extends Controller
{
    public function __invoke(Balances $balances, Habits $habits): JsonResponse
    {
        $all = $balances->all();
        $usd = Price::query()->where('kind', PriceKind::UsdEgp)->orderByDesc('effective_at')->orderByDesc('id')->first();

        return response()->json(['data' => [
            // Archived ones too: old entries still need their names.
            'accounts' => Account::query()->orderBy('sort')->orderBy('id')->get()->map(fn (Account $a): AccountResource => new AccountResource($a, $all[$a->id] ?? null)),
            'categories' => Category::query()->orderBy('sort')->orderBy('id')->get()->map(fn (Category $c): array => [
                'id' => $c->id, 'name' => $c->name, 'direction' => $c->direction->value, 'archived' => $c->archived_at !== null, 'fixed' => $c->isFixed(),
                // Given by the app to its own entries, so not offered when typing one.
                'automatic' => $c->isFixed() && $c->system_key !== Category::SALARY,
            ]),
            'people' => Person::query()->orderBy('name')->get()->map(fn (Person $p): array => ['id' => $p->id, 'name' => $p->name, 'archived' => $p->archived_at !== null]),
            'usd' => $usd ? ['value' => (string) $usd->value, 'at' => $usd->effective_at->toIso8601String()] : null,
            'descriptions' => $habits->descriptions(),
            'transfers' => $habits->transfers(),
        ]]);
    }
}
