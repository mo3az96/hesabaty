<?php

declare(strict_types=1);

use App\Domain\Ledger\NegativeBalance;
use App\Domain\Ledger\StaleOperation;
use App\Domain\Month\SecondSalary;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->redirectGuestsTo(fn (): ?string => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request): bool => $request->is('api/*'));

        // All are 409: `kind` tells which question to ask the user, or that their copy is outdated.
        $exceptions->dontReport([NegativeBalance::class, SecondSalary::class, StaleOperation::class]);
        $exceptions->render(fn (SecondSalary $e) => response()->json(['message' => $e->getMessage(), 'warnings' => $e->warnings, 'kind' => 'second_salary'], 409));
        $exceptions->render(fn (NegativeBalance $e) => response()->json(['message' => $e->getMessage(), 'warnings' => $e->warnings, 'short' => $e->short, 'kind' => 'negative_balance'], 409));
        $exceptions->render(fn (StaleOperation $e) => response()->json(['message' => __('ledger.stale'), 'kind' => 'stale'], 409));

        // Arabic messages for the framework's own errors.
        $exceptions->render(fn (AuthenticationException $e, Request $request) => response()->json(['message' => __('errors.unauthenticated')], 401));
        $exceptions->render(fn (NotFoundHttpException $e, Request $request) => $request->is('api/*') ? response()->json(['message' => __('errors.not_found')], 404) : null);
        $exceptions->render(fn (HttpException $e, Request $request) => $e->getPrevious() instanceof TokenMismatchException ? response()->json(['message' => __('errors.page_expired')], 419) : null);
    })->create();
