<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The app has one user and no registration. */
class CreateOwnerCommand extends Command
{
    protected $signature = 'app:owner {--reset-password : Set a new password for the existing owner and sign out every device}';

    protected $description = 'Create the owner, or reset the password';

    public function handle(): int
    {
        $user = User::query()->first();
        if ($user !== null && ! $this->option('reset-password')) {
            $this->error('The owner already exists. Use --reset-password to set a new password.');

            return self::FAILURE;
        }
        if ($user === null && $this->option('reset-password')) {
            $this->error('There is no owner yet. Run the command without --reset-password.');

            return self::FAILURE;
        }

        if ($user === null) {
            $user = new User([
                'username' => mb_strtolower(trim((string) $this->ask('Username'))),
                'name' => trim((string) $this->ask('Name shown in the app')),
            ]);
            if ($user->username === '' || $user->name === '') {
                $this->error('Both are needed.');

                return self::FAILURE;
            }
        }

        $password = (string) $this->secret('Password (10 characters or more)');
        if (mb_strlen($password) < 10 || strlen($password) > 72) {
            $this->error('The password must have 10 to 72 characters.');

            return self::FAILURE;
        }
        if ($password !== (string) $this->secret('The same password again')) {
            $this->error('The two passwords differ.');

            return self::FAILURE;
        }

        $user->password = $password;
        $user->setRememberToken(Str::random(60));
        $user->save();
        DB::table('sessions')->where('user_id', $user->id)->delete();
        $this->info('Done.');

        return self::SUCCESS;
    }
}
