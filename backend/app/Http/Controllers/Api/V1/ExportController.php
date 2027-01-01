<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Line;
use App\Models\Person;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Every line as a CSV file that a spreadsheet opens with its Arabic intact. */
final class ExportController extends Controller
{
    public function __invoke(): StreamedResponse
    {
        $people = Person::query()->pluck('name', 'id');

        return response()->streamDownload(function () use ($people): void {
            $file = fopen('php://output', 'w') ?: throw new \RuntimeException('No output.');
            fwrite($file, "\u{FEFF}");
            fputcsv($file, (array) __('export.columns'), escape: '');
            foreach (Line::query()->orderBy('date')->orderBy('id')->lazy(500) as $line) {
                fputcsv($file, [
                    $line->date->format('Y-m-d'), __("export.ledgers.{$line->ledger->value}"), self::text($line->description), (string) $line->amount,
                    $line->is_drawer ? __('export.drawer') : '', self::text($people[$line->person_id] ?? null),
                ], escape: '');
            }
            fclose($file);
        }, 'hesabaty-'.today()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store']);
    }

    /** A spreadsheet would run text that starts like a formula. */
    private static function text(?string $value): string
    {
        return $value !== null && preg_match('/^[=+\-@\t\r]/', $value) === 1 ? "'$value" : (string) $value;
    }
}
