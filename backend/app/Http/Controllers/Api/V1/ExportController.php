<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Category;
use App\Models\Contributor;
use App\Models\Operation;
use App\Models\Person;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Every operation as a CSV file that a spreadsheet opens with its Arabic intact. */
final class ExportController extends Controller
{
    public function __invoke(): StreamedResponse
    {
        $accounts = Account::query()->get()->keyBy('id');
        [$categories, $people, $contributors] = [Category::query()->pluck('name', 'id'), Person::query()->pluck('name', 'id'), Contributor::query()->pluck('name', 'id')];

        return response()->streamDownload(function () use ($accounts, $categories, $people, $contributors): void {
            $file = fopen('php://output', 'w') ?: throw new \RuntimeException('No output.');
            fwrite($file, "\u{FEFF}");
            fputcsv($file, (array) __('export.columns'), escape: '');
            foreach (Operation::query()->orderBy('date')->orderBy('id')->lazy(500) as $o) {
                $input = $o->payload;
                $from = $accounts->get($input['account_id'] ?? 0);
                $to = $accounts->get($input['to_account_id'] ?? 0);
                fputcsv($file, [
                    $o->date->format('Y-m-d'), __("export.types.{$o->type->value}"), self::text($o->description), self::text($categories[$o->category_id] ?? null),
                    self::text($people[$o->person_id] ?? $contributors[$o->contributor_id] ?? null), self::text($from?->name), self::text($to?->name),
                    $input['amount'] ?? '', $from->currency ?? 'EGP', $input['to_amount'] ?? '', $input['rate'] ?? '', $input['fee'] ?? '', self::text($o->note),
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
