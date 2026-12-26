<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Household\Weeks;
use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Habits;
use App\Enums\PriceKind;
use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Models\Category;
use App\Models\Contributor;
use App\Models\FixedItem;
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
            'contributors' => Contributor::query()->orderByDesc('is_me')->orderBy('id')->get()->map(fn (Contributor $c): array => [
                'id' => $c->id, 'name' => $c->name, 'amount' => (string) $c->amount, 'is_me' => $c->is_me, 'archived' => $c->archived_at !== null,
            ]),
            'fixed_items' => FixedItem::query()->orderBy('id')->get()->map(fn (FixedItem $i): array => [
                'id' => $i->id, 'name' => $i->name, 'amount' => (string) $i->amount, 'category_id' => $i->category_id, 'person_id' => $i->person_id,
                'account_id' => $i->account_id, 'fed_by_profit' => $i->fed_by_profit, 'last_month' => $i->last_month?->format('Y-m-d'), 'archived' => $i->archived_at !== null,
            ]),
            'weekly_budget' => Weeks::budget()?->__toString(),
            'usd' => $usd ? ['value' => (string) $usd->value, 'at' => $usd->effective_at->toIso8601String()] : null,
            'descriptions' => $habits->descriptions(),
            'transfers' => $habits->transfers(),
        ]]);
    }
}
