<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BackupController;
use App\Http\Controllers\Api\V1\ExportController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HoldingController;
use App\Http\Controllers\Api\V1\LineController;
use App\Http\Controllers\Api\V1\NotebookController;
use App\Http\Controllers\Api\V1\PersonController;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class)->withoutMiddleware(EnsureFrontendRequestsAreStateful::class);
    Route::post('auth/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::post('auth/change-password', [AuthController::class, 'changePassword']);
        Route::post('auth/logout', [AuthController::class, 'logout']);

        Route::get('notebook', NotebookController::class);
        Route::apiResource('lines', LineController::class)->except('show')->withTrashed(['destroy']);
        Route::post('lines/{line}/restore', [LineController::class, 'restore'])->withTrashed();
        Route::apiResource('people', PersonController::class)->only(['store', 'update']);

        Route::put('holdings/order', [HoldingController::class, 'order']);
        Route::put('holdings/cash', [HoldingController::class, 'cash']);
        Route::post('prices/automatic', [HoldingController::class, 'automatic']);
        Route::apiResource('holdings', HoldingController::class)->except('show');

        Route::get('backups', [BackupController::class, 'index']);
        Route::post('backups/downloaded', [BackupController::class, 'downloaded']);
        Route::get('backups/{name}', [BackupController::class, 'show'])->where('name', '[\w.-]+');
        Route::get('export/lines.csv', ExportController::class);
    });
});
