<?php

declare(strict_types=1);

namespace AntWorld\Http;

/** Lets only the game's own addresses call the API from a browser. */
final readonly class Cors
{
    /** @param list<string> $origins */
    public function __construct(private array $origins)
    {
    }

    public function allows(Request $request): bool
    {
        $origin = $request->header('origin');
        return $origin === '' || in_array($origin, $this->origins, true);
    }

    public function preflight(): Response
    {
        return new Response(204, '', [
            'Access-Control-Allow-Methods' => 'GET, POST, PUT, DELETE',
            'Access-Control-Allow-Headers' =>
                'Authorization, Content-Type, X-Device, X-Base-Revision, X-Saved-At, X-Pin-Base',
            'Access-Control-Max-Age' => '86400',
        ]);
    }

    public function decorate(Request $request, Response $response): Response
    {
        $origin = $request->header('origin');
        if ($origin === '' || !$this->allows($request)) {
            return $response->with(['Vary' => 'Origin']);
        }
        return $response->with([
            'Vary' => 'Origin',
            'Access-Control-Allow-Origin' => $origin,
            'Access-Control-Expose-Headers' => 'X-Revision, X-Saved-At, Retry-After',
        ]);
    }
}
