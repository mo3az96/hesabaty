<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\Backups;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

final class BackupController extends Controller
{
    public function __construct(private readonly Backups $backups) {}

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->backups->all(), 'downloaded_at' => $this->backups->lastDownload()]);
    }

    /** The app says so itself, after the whole file has arrived. */
    public function downloaded(): Response
    {
        $this->backups->downloaded();

        return response()->noContent();
    }

    public function show(string $name): BinaryFileResponse
    {
        return response()->download($this->backups->path($name) ?? abort(404), $name, ['Cache-Control' => 'no-store']);
    }
}
