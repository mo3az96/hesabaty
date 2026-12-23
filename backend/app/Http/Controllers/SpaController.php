<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** Hands out the built React app. */
final class SpaController extends Controller
{
    public function page(): BinaryFileResponse
    {
        return $this->send('index.html', 'text/html; charset=UTF-8');
    }

    /** From the root, so that it covers every page and not only /app. */
    public function worker(): BinaryFileResponse
    {
        return $this->send('sw.js', 'text/javascript; charset=UTF-8');
    }

    public function manifest(): BinaryFileResponse
    {
        return $this->send('manifest.webmanifest', 'application/manifest+json');
    }

    private function send(string $name, string $type): BinaryFileResponse
    {
        $path = config('app.spa_path').'/'.$name;
        abort_unless(is_file($path), 404);

        // Always asked for again, or phones would never receive an update.
        return response()->file($path, ['Content-Type' => $type, 'Cache-Control' => 'no-cache']);
    }
}
