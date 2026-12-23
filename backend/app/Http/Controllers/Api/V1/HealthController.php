<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

/** Open to anyone, so it says nothing about the server beyond "the app and its database answer". */
final class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::table('accounts')->exists();
        } catch (Throwable $e) {
            report($e);

            return response()->json(['status' => 'error'], 503);
        }

        return response()->json(['status' => 'ok']);
    }
}
