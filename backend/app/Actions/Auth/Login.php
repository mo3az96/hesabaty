<?php

declare(strict_types=1);

namespace App\Actions\Auth;

use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

final class Login
{
    /** Per address only: a limit across all addresses would let a stranger lock the owner out. */
    private const ATTEMPTS = 5;

    private const DECAY_SECONDS = 900;

    public function handle(string $username, string $password, string $ip): User
    {
        $username = mb_strtolower(trim($username));
        $key = "login:$ip";
        if (RateLimiter::tooManyAttempts($key, self::ATTEMPTS)) {
            abort(429, __('auth.throttle', ['minutes' => (int) ceil(RateLimiter::availableIn($key) / 60)]));
        }

        if (! Auth::guard('web')->attempt(['username' => $username, 'password' => $password], remember: true)) {
            RateLimiter::hit($key, self::DECAY_SECONDS);

            throw ValidationException::withMessages(['username' => __('auth.failed')]);
        }

        RateLimiter::clear($key);
        request()->session()->regenerate();

        /** @var User */
        return Auth::guard('web')->user();
    }
}
