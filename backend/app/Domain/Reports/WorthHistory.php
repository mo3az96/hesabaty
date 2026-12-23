<?php

declare(strict_types=1);

namespace App\Domain\Reports;

use App\Domain\Ledger\NetWorth;
use App\Models\Setting;
use App\Models\WorthSnapshot;

/** Net worth as it stood on the 1st of each month. */
final class WorthHistory
{
    public function __construct(private readonly NetWorth $worth) {}

    /** Worked out again while its month lasts, so that late entries and corrections count. After that it stays as it is. */
    public function store(): void
    {
        if (! Setting::read('setup_done', false)) {
            return;
        }
        $first = today()->startOfMonth()->format('Y-m-d');
        $worth = $this->worth->at($first);
        WorthSnapshot::query()->updateOrCreate(['date' => $first], [
            'total' => $worth['total'], 'lines' => array_map('strval', $worth['lines']), 'complete' => $worth['missing_prices'] === [],
        ]);
    }

    /** @return list<array{date: string, total: string, complete: bool}> oldest first, ending with today */
    public function all(): array
    {
        $today = today()->format('Y-m-d');
        $now = $this->worth->at();

        return [
            ...WorthSnapshot::query()->where('date', '<', $today)->orderBy('date')->get()->map(fn (WorthSnapshot $s): array => [
                'date' => $s->date->format('Y-m-d'), 'total' => (string) $s->total, 'complete' => $s->complete,
            ])->all(),
            ['date' => $today, 'total' => (string) $now['total'], 'complete' => $now['missing_prices'] === []],
        ];
    }
}
