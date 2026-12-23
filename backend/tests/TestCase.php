<?php

declare(strict_types=1);

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected bool $seed = true;

    protected function setUp(): void
    {
        parent::setUp();

        // Requests from the SPA origin get the session, like in the browser.
        $this->withHeader('Referer', 'http://localhost:5183');
    }
}
