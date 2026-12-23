<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AccountController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BootstrapController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\OperationController;
use App\Http\Controllers\Api\V1\PersonController;
use App\Http\Controllers\Api\V1\PriceController;
use App\Http\Controllers\Api\V1\SummaryController;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class)->withoutMiddleware(EnsureFrontendRequestsAreStateful::class);
    Route::post('auth/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::post('auth/change-password', [AuthController::class, 'changePassword']);
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::post('auth/logout-others', [AuthController::class, 'logoutOthers']);

        Route::get('summary', SummaryController::class);
        Route::get('bootstrap', BootstrapController::class);

        Route::post('operations/preview', [OperationController::class, 'preview'])->name('operations.preview');
        Route::post('operations/{operation}/restore', [OperationController::class, 'restore'])->whereNumber('operation');
        Route::apiResource('operations', OperationController::class);

        Route::apiResource('accounts', AccountController::class)->only(['store', 'update']);
        Route::get('categories/uncategorised', [CategoryController::class, 'uncategorised']);
        Route::post('categories/categorise', [CategoryController::class, 'categorise']);
        Route::apiResource('categories', CategoryController::class)->only(['store', 'update']);
        Route::apiResource('people', PersonController::class)->only(['store', 'update']);
        Route::post('prices', [PriceController::class, 'store']);
    });
});
