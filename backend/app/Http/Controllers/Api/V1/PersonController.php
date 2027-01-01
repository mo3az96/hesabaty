<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Person;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** The list itself comes with the notebook. */
final class PersonController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $person = Person::query()->create($request->validate(['name' => ['required', 'string', 'max:60', 'unique:people']]));

        return response()->json(['data' => ['id' => $person->id]], 201);
    }

    public function update(Request $request, Person $person): Response
    {
        $person->update($request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:60', Rule::unique('people')->ignore($person)],
            'archived' => ['boolean'],
        ]));

        return response()->noContent();
    }
}
