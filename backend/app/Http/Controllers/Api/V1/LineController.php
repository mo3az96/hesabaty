<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\Ledger;
use App\Http\Controllers\Controller;
use App\Http\Requests\LineRequest;
use App\Http\Resources\LineResource;
use App\Models\Line;
use App\Support\ArabicText;
use App\Support\Stale;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class LineController extends Controller
{
    private const MOST_FOUND = 200;

    /** Searches every month of one ledger. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $input = $request->validate(['ledger' => ['required', Rule::enum(Ledger::class)], 'q' => ['required', 'string', 'max:120']]);
        $words = addcslashes(ArabicText::key($input['q']), '%_\\');

        return LineResource::collection(Line::query()->where('ledger', $input['ledger'])->where('search_key', 'like', "%$words%")
            ->orderByDesc('date')->orderByDesc('id')->limit(self::MOST_FOUND)->get());
    }

    /** The UUID was made by the phone, so sending the same line again changes nothing. */
    public function store(LineRequest $request): JsonResponse
    {
        $known = fn (): ?Line => Line::withTrashed()->where('uuid', $request->validated('uuid'))->first();
        $line = $known();
        $status = 200;
        if ($line === null) {
            try {
                $line = Line::query()->create($request->validated());
                $status = 201;
            } catch (UniqueConstraintViolationException $e) {
                $line = $known() ?? throw $e;
            }
        }

        return (new LineResource($line))->response()->setStatusCode($status);
    }

    public function update(LineRequest $request, Line $line): LineResource
    {
        return DB::transaction(function () use ($request, $line): LineResource {
            $current = $this->unchanged($line, (int) $request->validated('version'));
            $current->update([...$request->validated(), 'version' => $current->version + 1]);

            return new LineResource($current);
        });
    }

    public function destroy(Request $request, Line $line): Response
    {
        $version = $request->validate(['version' => ['required', 'integer']])['version'];
        DB::transaction(function () use ($line, $version): void {
            if (! $line->trashed()) {
                $this->unchanged($line, (int) $version)->delete();
            }
        });

        return response()->noContent();
    }

    public function restore(Line $line): LineResource
    {
        $line->restore();

        return new LineResource($line);
    }

    private function unchanged(Line $line, int $version): Line
    {
        $current = Line::query()->lockForUpdate()->find($line->id);

        return $current !== null && $current->version === $version ? $current : throw new Stale;
    }
}
