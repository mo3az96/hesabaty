<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Enums\OperationType;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Operation;
use App\Support\ArabicText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class CategoryController extends Controller
{
    private const SPENDING = [OperationType::Expense, OperationType::HouseExpense];

    public function store(Request $request): JsonResponse
    {
        $input = $request->validate(['name' => ['required', 'string', 'max:60'], 'direction' => ['required', 'in:income,expense']]);
        $this->refuseTaken($input['name'], $input['direction']);
        $category = Category::query()->create([...$input, 'sort' => 100]);

        return response()->json(['data' => ['id' => $category->id, 'name' => $category->name]], 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $input = $request->validate(['name' => ['string', 'max:60', 'filled'], 'archived' => ['boolean']]);
        if (isset($input['name'])) {
            $this->refuseTaken($input['name'], $category->direction->value, $category->id);
            $category->name = $input['name'];
        }
        if (isset($input['archived'])) {
            if ($category->isFixed()) {
                throw Chart::error('archived', 'cannot_archive');
            }
            $category->archived_at = $input['archived'] ? now() : null;
        }
        $category->save();

        return response()->json(['data' => ['id' => $category->id, 'name' => $category->name]]);
    }

    /** Spending without a category, one line per description. */
    public function uncategorised(): JsonResponse
    {
        $rows = Operation::query()->toBase()->join('effects', 'effects.operation_id', '=', 'operations.id')
            ->whereNull('operations.deleted_at')->whereNull('operations.category_id')->whereNotNull('description_key')
            ->whereIn('type', array_column(self::SPENDING, 'value'))
            ->groupBy('description_key')->orderByRaw('COUNT(*) DESC')->limit(200)
            ->selectRaw('description_key AS `key`, MAX(description) AS description, COUNT(*) AS times, SUM(effects.amount) AS total')->get();

        return response()->json(['data' => $rows]);
    }

    /** Files every uncategorised entry with this description under one category. */
    public function categorise(Request $request, Ledger $ledger): Response
    {
        $input = $request->validate([
            'key' => ['required', 'string'],
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')->where('direction', 'expense')],
        ]);
        DB::transaction(fn () => Operation::query()->whereNull('category_id')->where('description_key', $input['key'])->whereIn('type', self::SPENDING)->get()
            ->each(fn (Operation $o) => $ledger->change($o, $ledger->entered($o)->with(['category_id' => $input['category_id']]), $o->version, acceptNegative: true)));

        return response()->noContent();
    }

    private function refuseTaken(string $name, string $direction, ?int $except = null): void
    {
        if (Category::query()->where('name_key', ArabicText::key($name))->where('direction', $direction)->whereKeyNot($except ?? 0)->exists()) {
            throw Chart::error('name', 'name_taken');
        }
    }
}
