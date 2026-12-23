<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

beforeEach(function (): void {
    $this->owner = User::factory()->create(['username' => 'owner']);
});

it('signs in, stays signed in with a long-lived cookie, and signs out', function (): void {
    $response = $this->postJson('/api/v1/auth/login', ['username' => ' Owner ', 'password' => 'correct-horse'])->assertOk()->assertJsonPath('data.user.username', 'owner');
    $remember = collect($response->headers->getCookies())->first(fn ($c) => str_starts_with($c->getName(), 'remember_web'));
    expect($remember)->not->toBeNull()->and($remember->getExpiresTime())->toBeGreaterThan(now()->addYear()->getTimestamp());

    $this->getJson('/api/v1/auth/me')->assertOk();
    $this->postJson('/api/v1/auth/logout')->assertNoContent();
    app('auth')->forgetGuards();
    $this->getJson('/api/v1/auth/me')->assertUnauthorized()->assertJsonPath('message', 'سجّل الدخول من جديد');
});

it('slows down password guessing', function (): void {
    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/login', ['username' => 'owner', 'password' => 'wrong'])->assertUnprocessable();
    }
    $this->postJson('/api/v1/auth/login', ['username' => 'owner', 'password' => 'correct-horse'])->assertStatus(429);
});

it('keeps everything behind the login', function (): void {
    $this->getJson('/api/v1/summary')->assertUnauthorized();
    $this->getJson('/api/v1/health')->assertOk()->assertExactJson(['status' => 'ok']);
});

it('ends other sessions when asked, and when the password changes', function (): void {
    $elsewhere = fn () => DB::table('sessions')->insert(['id' => fake()->uuid(), 'user_id' => $this->owner->id, 'payload' => '', 'last_activity' => time()]);
    $this->actingAs($this->owner);
    $token = $this->owner->getRememberToken();

    $elsewhere();
    $this->postJson('/api/v1/auth/logout-others')->assertNoContent();
    expect(DB::table('sessions')->count())->toBe(0)->and($this->owner->fresh()->getRememberToken())->not->toBe($token);

    $elsewhere();
    $new = ['password' => 'new-long-password', 'password_confirmation' => 'new-long-password'];
    $this->postJson('/api/v1/auth/change-password', ['current_password' => 'nope', ...$new])->assertUnprocessable()->assertJsonValidationErrors('current_password');
    $this->postJson('/api/v1/auth/change-password', ['current_password' => 'correct-horse', ...$new])->assertOk();
    expect(DB::table('sessions')->count())->toBe(0)->and(Hash::check('new-long-password', $this->owner->fresh()->password))->toBeTrue();
});

it('creates one owner only, from the command line', function (): void {
    $this->artisan('app:owner')->assertFailed();
    $this->owner->delete();
    $this->artisan('app:owner')
        ->expectsQuestion('Username', 'Me')->expectsQuestion('Name shown in the app', 'Me')
        ->expectsQuestion('Password (10 characters or more)', 'long-enough-1')->expectsQuestion('The same password again', 'long-enough-1')
        ->assertSuccessful();
    expect(Hash::check('long-enough-1', User::sole()->password))->toBeTrue();
});
