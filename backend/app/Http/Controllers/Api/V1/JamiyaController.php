<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Openings;
use App\Enums\AccountKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\JamiyaRequest;
use App\Models\Account;
use App\Models\Jamiya;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

final class JamiyaController extends Controller
{
    public function __construct(private readonly Openings $openings) {}

    public function store(JamiyaRequest $request): JsonResponse
    {
        return $this->save($request, new Jamiya)->setStatusCode(201);
    }

    public function update(JamiyaRequest $request, Jamiya $jamiya): JsonResponse
    {
        return $this->save($request, $jamiya);
    }

    private function save(JamiyaRequest $request, Jamiya $jamiya): JsonResponse
    {
        DB::transaction(function () use ($request, $jamiya): void {
            $input = $request->validated();
            $account = $jamiya->exists ? $jamiya->account : new Account(['kind' => AccountKind::Jamiya, 'currency' => 'EGP', 'sort' => 100]);
            $account->fill(['name' => trim($input['name'])])->save();
            unset($input['name']);
            $jamiya->fill([...$input, 'account_id' => $account->id, 'start_month' => Carbon::parse($input['start_month'])->startOfMonth()->format('Y-m-d')])->save();
            if ($jamiya->fed_by_profit) {
                Jamiya::query()->whereKeyNot($jamiya->id)->update(['fed_by_profit' => false]);
            }
            $this->openings->set($account, $jamiya->opening());
        });

        return response()->json(['data' => ['id' => $jamiya->id]]);
    }
}
