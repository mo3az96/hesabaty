<?php

declare(strict_types=1);

namespace App\Actions\Auth;

use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Ends every other session and makes the "remember me" cookies of other devices useless. */
final class SignOutOtherDevices
{
    public function handle(User $user): void
    {
        $user->setRememberToken(Str::random(60));
        $user->save();
        request()->session()->regenerate();
        DB::table('sessions')->where('user_id', $user->id)->where('id', '!=', request()->session()->getId())->delete();

        // This device gets a new cookie for the new token.
        Auth::guard('web')->login($user, remember: true);
    }
}
