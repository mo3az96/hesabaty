<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Http\Controllers\Controller;
use App\Models\Person;
use App\Support\ArabicText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Who an expense was for. */
final class PersonController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $input = $request->validate(['name' => ['required', 'string', 'max:60']]);
        $this->refuseTaken($input['name']);
        $person = Person::query()->create($input);

        return response()->json(['data' => ['id' => $person->id, 'name' => $person->name]], 201);
    }

    public function update(Request $request, Person $person): JsonResponse
    {
        $input = $request->validate(['name' => ['string', 'max:60', 'filled'], 'archived' => ['boolean']]);
        if (isset($input['name'])) {
            $this->refuseTaken($input['name'], $person->id);
            $person->name = $input['name'];
        }
        if (isset($input['archived'])) {
            $person->archived_at = $input['archived'] ? now() : null;
        }
        $person->save();

        return response()->json(['data' => ['id' => $person->id, 'name' => $person->name]]);
    }

    private function refuseTaken(string $name, ?int $except = null): void
    {
        if (Person::query()->where('name_key', ArabicText::key($name))->whereKeyNot($except ?? 0)->exists()) {
            throw Chart::error('name', 'name_taken');
        }
    }
}
