<?php

declare(strict_types=1);

namespace AntWorld\Http;

use Closure;

/** Finds the controller action of a request. `{name}` in a path stands for a whole number. */
final class Router
{
    /** @var list<array{string, string, Closure(Request, int...): Response}> */
    private array $routes = [];

    /** @param Closure(Request, int...): Response $action */
    public function add(string $method, string $path, Closure $action): self
    {
        $pattern = '~^' . preg_replace('/\{\w+\}/', '(\d{1,9})', $path) . '$~D';
        $this->routes[] = [$method, $pattern, $action];
        return $this;
    }

    public function dispatch(Request $request): Response
    {
        $known = false;
        foreach ($this->routes as [$method, $pattern, $action]) {
            if (!preg_match($pattern, $request->path, $match)) {
                continue;
            }
            $known = true;
            if ($method === $request->method) {
                return $action($request, ...array_map(intval(...), array_slice($match, 1)));
            }
        }
        throw $known ? new HttpError(405, 'bad-method') : new HttpError(404, 'not-found');
    }
}
