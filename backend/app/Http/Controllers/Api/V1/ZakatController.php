<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Domain\Ledger\Chart;
use App\Domain\Zakat\Hijri;
use App\Domain\Zakat\Zakat;
use App\Domain\Zakat\ZakatRecords;
use App\Http\Controllers\Controller;
use App\Http\Requests\ZakatPaymentRequest;
use App\Http\Requests\ZakatYearRequest;
use App\Models\Operation;
use App\Models\ZakatChoice;
use App\Models\ZakatRecord;
use App\Rules\DecimalString;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class ZakatController extends Controller
{
    public function __construct(private readonly Zakat $zakat, private readonly ZakatRecords $records) {}

    public function show(): JsonResponse
    {
        $today = today()->format('Y-m-d');

        return response()->json(['data' => [
            'hijri' => ['label' => Hijri::label($today), 'year' => Hijri::of($today)['year'], 'ramadan' => Hijri::ramadan($today)],
            ...$this->zakat->now(),
            'records' => ZakatRecord::query()->orderByDesc('hijri_year')->get()->map(fn (ZakatRecord $r): array => $this->row($r)),
        ]]);
    }

    /** Remembers what I decided about one line. A null forgets it. */
    public function choose(Request $request): Response
    {
        $input = $request->validate([
            'key' => ['required', 'string'],
            'included' => ['present', 'nullable', 'boolean'],
            'percent' => ['sometimes', $this->percent()],
        ]);
        if (! in_array($input['key'], array_column($this->zakat->now()['lines'], 'key'), true)) {
            throw Chart::error('key', 'zakat.line_gone');
        }
        if ($input['included'] === null) {
            ZakatChoice::query()->where('key', $input['key'])->delete();
        } else {
            ZakatChoice::query()->updateOrCreate(['key' => $input['key']], collect($input)->only(['included', 'percent'])->all());
        }

        return response()->noContent();
    }

    public function freeze(ZakatPaymentRequest $request): JsonResponse
    {
        $record = $this->records->freeze($request->validated('uuid'), $request->validated('due'), $request->payment(), $request->boolean('accept_negative'));

        return response()->json(['data' => $this->details($record)], 201);
    }

    public function record(ZakatRecord $record): JsonResponse
    {
        return response()->json(['data' => $this->details($record)]);
    }

    public function pay(ZakatPaymentRequest $request, ZakatRecord $record): JsonResponse
    {
        $this->records->pay($record, (array) $request->payment(), $request->boolean('accept_negative'));

        return response()->json(['data' => $this->details($record)], 201);
    }

    public function store(ZakatYearRequest $request): JsonResponse
    {
        return response()->json(['data' => $this->details($this->records->byHand($request->year()))], 201);
    }

    public function update(ZakatYearRequest $request, ZakatRecord $record): JsonResponse
    {
        if (! $record->by_hand) {
            throw Chart::error('record', 'zakat.frozen');
        }

        return response()->json(['data' => $this->details($this->records->byHand($request->year(), $record))]);
    }

    public function destroy(ZakatRecord $record): Response
    {
        $this->records->delete($record);

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function row(ZakatRecord $record): array
    {
        $paid = $record->paid();
        $left = $record->due->minus($paid);

        return [
            'id' => $record->id, 'hijri_year' => $record->hijri_year, 'date' => $record->date?->format('Y-m-d'), 'by_hand' => $record->by_hand,
            'due' => (string) $record->due, 'paid' => (string) $paid, 'left' => $left->isPositive() ? (string) $left : '0.00',
        ];
    }

    /** @return array<string, mixed> */
    private function details(ZakatRecord $record): array
    {
        return [
            ...$this->row($record),
            'paid_before' => (string) $record->paid_before,
            'snapshot' => $record->snapshot,
            'payments' => $record->payments()->with('effects')->orderByDesc('date')->orderByDesc('id')->get()->map(fn (Operation $o): array => [
                'id' => $o->id, 'date' => $o->date->format('Y-m-d'), 'amount' => (string) $o->effects->first()?->amount,
            ]),
        ];
    }

    private function percent(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail): void {
            (new DecimalString(places: 2, integerDigits: 3))->validate($attribute, $value, $fail);
            if (is_string($value) && is_numeric($value) && bccomp($value, '100', 2) > 0) {
                $fail('validation.percent')->translate();
            }
        };
    }
}
