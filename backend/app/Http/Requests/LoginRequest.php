<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['username' => ['required', 'string', 'max:50'], 'password' => ['required', 'string', 'max:72']];
    }
}
