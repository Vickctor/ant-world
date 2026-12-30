<?php

declare(strict_types=1);

namespace AntWorld\Tests;

use AntWorld\Http\Request;

final class HttpTest extends ServerTestCase
{
    public function testOnlyTheGameMayCallFromABrowser(): void
    {
        $ask = fn (string $origin) => $this->app->handle(
            new Request('OPTIONS', '/v1/saves', ['origin' => $origin]),
        );
        self::assertSame(self::ORIGIN, $ask(self::ORIGIN)->headers['Access-Control-Allow-Origin']);
        self::assertArrayNotHasKey('Access-Control-Allow-Origin', $ask('https://evil.example')->headers);
    }

    public function testRefusalsReachTheGameToo(): void
    {
        $response = $this->call('GET', '/v1/nothing');
        self::assertRefused(404, 'not-found', $response);
        self::assertSame(self::ORIGIN, $response->headers['Access-Control-Allow-Origin']);
        self::assertRefused(405, 'bad-method', $this->call('PUT', '/v1/health'));
    }

    public function testPlainHttpIsRefused(): void
    {
        self::assertRefused(403, 'https-only', $this->app->handle(new Request('GET', '/v1/health', secure: false)));
    }

    public function testATooLargeSaveIsRefused(): void
    {
        $this->openVault();
        self::assertRefused(413, 'too-large', $this->app->handle(new Request('PUT', '/v1/saves', [
            'authorization' => 'Bearer ' . self::token(),
        ], tooLarge: true)));
    }

    public function testAFailureTellsNothingOfItself(): void
    {
        $log = ini_set('error_log', '/dev/null');
        $response = $this->call('GET', '/v1/vault'); // Nothing is installed yet.
        ini_set('error_log', (string) $log);
        self::assertRefused(500, 'server-error', $response);
        self::assertStringNotContainsString('antworld_', $response->body);
    }
}
