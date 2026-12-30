<?php

declare(strict_types=1);

namespace AntWorld\Tests;

use AntWorld\Application;
use AntWorld\Config;
use AntWorld\Http\Request;
use AntWorld\Http\Response;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * The whole server on a real database: a fresh SQLite file, or the MySQL named by
 * ANTWORLD_TEST_DSN (its antworld_ tables are dropped before every test).
 */
abstract class ServerTestCase extends TestCase
{
    protected const ORIGIN = 'https://game.example';
    protected const ADMIN_KEY = 'a-test-key-of-enough-length';
    protected const PHONE = '11111111111111111111111111111111';
    protected const LAPTOP = '22222222222222222222222222222222';

    protected FakeClock $clock;
    protected Application $app;
    protected string $folder;

    protected function setUp(): void
    {
        $this->folder = sys_get_temp_dir() . '/antworld-' . bin2hex(random_bytes(6));
        mkdir($this->folder . '/storage', recursive: true);
        $this->clock = new FakeClock(1_800_000_000_000);
        $config = $this->config();
        if (str_starts_with($config->dsn, 'mysql:')) {
            $this->dropTables(new PDO($config->dsn, $config->dbUser, $config->dbPassword));
        }
        $this->app = new Application($config, $this->clock);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->folder . '/storage/*/*') ?: [] as $file) {
            unlink($file);
        }
        array_map(rmdir(...), glob($this->folder . '/storage/*') ?: []);
        rmdir($this->folder . '/storage');
        array_map(unlink(...), glob($this->folder . '/*') ?: []);
        rmdir($this->folder);
    }

    protected function config(): Config
    {
        return new Config(
            dsn: getenv('ANTWORLD_TEST_DSN') ?: "sqlite:$this->folder/db.sqlite",
            dbUser: getenv('ANTWORLD_TEST_USER') ?: '',
            dbPassword: getenv('ANTWORLD_TEST_PASSWORD') ?: '',
            adminKey: self::ADMIN_KEY,
            allowedOrigins: [self::ORIGIN],
            storageDir: $this->folder . '/storage',
            maxSaveBytes: 1000,
        );
    }

    // --- The owner

    protected function signIn(): string
    {
        $response = $this->app->handle(
            new Request('POST', '/admin/login', form: ['key' => self::ADMIN_KEY]),
        );
        self::assertSame(303, $response->status);
        return strtok($response->headers['Set-Cookie'], ';');
    }

    /** @param array<string, string> $form */
    protected function admin(string $cookie, string $action, array $form = []): Response
    {
        $page = $this->app->handle(new Request('GET', '/admin', ['cookie' => $cookie]));
        preg_match('/name="token" value="(\w+)"/', $page->body, $match);
        return $this->app->handle(new Request(
            'POST',
            "/admin/$action",
            ['cookie' => $cookie],
            form: ['token' => $match[1] ?? ''] + $form,
        ));
    }

    /** Installs the server, and gives an invite. */
    protected function invite(): string
    {
        $cookie = $this->signIn();
        $this->admin($cookie, 'install');
        $page = $this->admin($cookie, 'invite');
        self::assertSame(1, preg_match('/class="code">([\w-]+)</', $page->body, $match));
        return $match[1];
    }

    // --- The player

    protected static function token(string $seed = 'player'): string
    {
        return rtrim(strtr(base64_encode(hash('sha256', $seed, true)), '+/', '-_'), '=');
    }

    /** @param array<string, string> $headers */
    protected function call(
        string $method,
        string $path,
        string $device = self::PHONE,
        string $body = '',
        array $headers = [],
        ?string $token = null,
    ): Response {
        return $this->app->handle(new Request($method, $path, $headers + [
            'authorization' => 'Bearer ' . ($token ?? self::token()),
            'x-device' => $device,
            'content-length' => (string) strlen($body),
            'origin' => self::ORIGIN,
        ], $body));
    }

    protected function openVault(): void
    {
        $body = json_encode(['invite' => $this->invite()]);
        self::assertSame(201, $this->call('POST', '/v1/vault', body: $body)->status);
    }

    /** @param array<string, string> $headers */
    protected function upload(int $base, string $bytes, string $device = self::PHONE, array $headers = []): Response
    {
        return $this->call('PUT', '/v1/saves', $device, $bytes, $headers + [
            'x-base-revision' => (string) $base,
            'x-saved-at' => (string) $this->clock->now(),
        ]);
    }

    /** @return array<string, mixed> */
    protected static function data(Response $response): array
    {
        return json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);
    }

    protected static function assertRefused(int $status, string $error, Response $response): void
    {
        self::assertSame([$status, $error], [$response->status, self::data($response)['error'] ?? null]);
    }

    private function dropTables(PDO $pdo): void
    {
        foreach (['vaults', 'saves', 'invites', 'meta'] as $table) {
            $pdo->exec("DROP TABLE IF EXISTS antworld_$table");
        }
    }
}
