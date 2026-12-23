<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\Login;
use App\Actions\Auth\SignOutOtherDevices;
use App\Http\Controllers\Controller;
use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\SessionResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

final class AuthController extends Controller
{
    public function login(LoginRequest $request, Login $login): SessionResource
    {
        return new SessionResource($login->handle($request->string('username')->value(), $request->string('password')->value(), (string) $request->ip()));
    }

    public function me(Request $request): SessionResource
    {
        return new SessionResource($request->user());
    }

    public function changePassword(ChangePasswordRequest $request, SignOutOtherDevices $others): SessionResource
    {
        /** @var User $user */
        $user = $request->user();
        $user->update(['password' => $request->string('password')->value()]);
        $others->handle($user);

        return new SessionResource($user);
    }

    public function logoutOthers(Request $request, SignOutOtherDevices $others): Response
    {
        /** @var User $user */
        $user = $request->user();
        $others->handle($user);

        return response()->noContent();
    }

    public function logout(Request $request): Response
    {
        Auth::guard('web')->logoutCurrentDevice();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
