<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SettingsRequest;
use App\Models\Setting;
use Illuminate\Http\Response;

final class SettingController extends Controller
{
    public function update(SettingsRequest $request): Response
    {
        foreach ($request->validated() as $key => $value) {
            Setting::write($key, $value);
        }

        return response()->noContent();
    }
}
