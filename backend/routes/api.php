<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AccountController;
use App\Http\Controllers\Api\V1\AssetController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BackupController;
use App\Http\Controllers\Api\V1\BootstrapController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\ContributorController;
use App\Http\Controllers\Api\V1\ExportController;
use App\Http\Controllers\Api\V1\FixedItemController;
use App\Http\Controllers\Api\V1\GoldController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HouseholdController;
use App\Http\Controllers\Api\V1\JamiyaController;
use App\Http\Controllers\Api\V1\MonthController;
use App\Http\Controllers\Api\V1\OperationController;
use App\Http\Controllers\Api\V1\PaydayController;
use App\Http\Controllers\Api\V1\PersonAccountController;
use App\Http\Controllers\Api\V1\PersonController;
use App\Http\Controllers\Api\V1\PriceController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SettingController;
use App\Http\Controllers\Api\V1\SetupController;
use App\Http\Controllers\Api\V1\StatementController;
use App\Http\Controllers\Api\V1\SummaryController;
use App\Http\Controllers\Api\V1\WealthController;
use App\Http\Controllers\Api\V1\ZakatController;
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
        Route::put('operations/{operation}/amount', [OperationController::class, 'amount']);
        Route::apiResource('operations', OperationController::class);

        Route::apiResource('accounts', AccountController::class)->only(['store', 'update']);
        Route::get('categories/uncategorised', [CategoryController::class, 'uncategorised']);
        Route::post('categories/categorise', [CategoryController::class, 'categorise']);
        Route::get('accounts/{account}/statement', StatementController::class);
        Route::apiResource('person-accounts', PersonAccountController::class)->only(['store', 'update'])->parameters(['person-accounts' => 'account']);
        Route::apiResource('categories', CategoryController::class)->only(['store', 'update']);
        Route::apiResource('people', PersonController::class)->only(['store', 'update']);
        Route::get('prices', [PriceController::class, 'index']);
        Route::post('prices', [PriceController::class, 'store']);
        Route::post('prices/automatic', [PriceController::class, 'automatic']);
        Route::post('prices/confirm', [PriceController::class, 'confirm']);
        Route::post('prices/refresh', [PriceController::class, 'refresh']);
        Route::put('settings', [SettingController::class, 'update']);

        Route::apiResource('months', MonthController::class)->except('show');
        Route::get('payday', [PaydayController::class, 'show']);
        Route::post('payday', [PaydayController::class, 'store']);
        Route::post('payday/preview', [PaydayController::class, 'preview']);
        Route::apiResource('fixed-items', FixedItemController::class)->only(['store', 'update']);

        Route::get('household', [HouseholdController::class, 'show']);
        Route::put('household/weeks/{start}', [HouseholdController::class, 'budget'])->where('start', '\d{4}-\d{2}-\d{2}');
        Route::post('household/weeks/{start}/start', [HouseholdController::class, 'start'])->where('start', '\d{4}-\d{2}-\d{2}');
        Route::apiResource('contributors', ContributorController::class)->only(['store', 'update']);

        Route::get('setup', [SetupController::class, 'show']);
        Route::put('setup', [SetupController::class, 'update']);
        Route::get('wealth', WealthController::class);
        Route::post('gold', [GoldController::class, 'store']);
        Route::put('gold/{operation}', [GoldController::class, 'update']);
        Route::apiResource('jamiyas', JamiyaController::class)->only(['store', 'update']);
        Route::apiResource('assets', AssetController::class)->only(['store', 'update', 'destroy']);
        Route::delete('assets/{asset}/valuations/{date}', [AssetController::class, 'forget'])->where('date', '\d{4}-\d{2}-\d{2}');

        Route::get('zakat', [ZakatController::class, 'show']);
        Route::put('zakat/lines', [ZakatController::class, 'choose']);
        Route::post('zakat/freeze', [ZakatController::class, 'freeze'])->name('zakat.freeze');
        Route::post('zakat/records', [ZakatController::class, 'store']);
        Route::get('zakat/records/{record}', [ZakatController::class, 'record']);
        Route::put('zakat/records/{record}', [ZakatController::class, 'update']);
        Route::delete('zakat/records/{record}', [ZakatController::class, 'destroy']);
        Route::post('zakat/records/{record}/payments', [ZakatController::class, 'pay']);

        Route::get('reports/month', [ReportController::class, 'month']);
        Route::get('reports/worth', [ReportController::class, 'worth']);

        Route::get('backups', [BackupController::class, 'index']);
        Route::post('backups/downloaded', [BackupController::class, 'downloaded']);
        Route::get('backups/{name}', [BackupController::class, 'show'])->where('name', '[\w.-]+');
        Route::get('export/operations.csv', ExportController::class);
    });
});
