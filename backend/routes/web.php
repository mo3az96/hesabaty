<?php

declare(strict_types=1);

use App\Http\Controllers\SpaController;
use Illuminate\Support\Facades\Route;

// One origin: the built React app lives in public/app and is served from here. No session: a page load needs no database.
Route::withoutMiddleware('web')->group(function (): void {
    Route::get('sw.js', [SpaController::class, 'worker']);
    Route::get('manifest.webmanifest', [SpaController::class, 'manifest']);
    // An unknown API path stays a JSON 404, and a missing build file stays a 404 instead of the page.
    Route::get('{path?}', [SpaController::class, 'page'])->where('path', '(?!(?:api|sanctum|app|up)(?:/|$)).*');
});
