<?php

declare(strict_types=1);

namespace AntWorld\Tests;

use AntWorld\Http\Request;

final class AdminTest extends ServerTestCase
{
    public function testTheKeyIsNeeded(): void
    {
        $wrong = $this->app->handle(new Request('POST', '/admin/login', form: ['key' => 'guess']));
        self::assertSame(403, $wrong->status);
        self::assertStringNotContainsString('Állapot', $this->app->handle(new Request('GET', '/admin'))->body);
        self::assertRefused(403, 'signed-out', $this->app->handle(new Request('POST', '/admin/invite')));
    }

    public function testAForgedOrOldCookieIsRefused(): void
    {
        $cookie = $this->signIn();
        $later = preg_replace('/=\d+/', '=' . ($this->clock->now() * 2), $cookie);
        self::assertStringContainsString('Admin kulcs', $this->pageOf((string) $later));
        $this->clock->wait(3600);
        self::assertStringContainsString('Admin kulcs', $this->pageOf($cookie));
    }

    public function testAFormWithoutItsTokenIsRefused(): void
    {
        $cookie = $this->signIn();
        $forged = new Request('POST', '/admin/install', ['cookie' => $cookie], form: ['token' => 'x']);
        self::assertRefused(403, 'signed-out', $this->app->handle($forged));
    }

    public function testInstallsOnceAndCanBeAskedAgain(): void
    {
        $cookie = $this->signIn();
        self::assertStringContainsString('Táblák létrehozása', $this->pageOf($cookie));
        self::assertSame(303, $this->admin($cookie, 'install')->status);
        self::assertSame(303, $this->admin($cookie, 'install')->status);
        self::assertStringContainsString('0 játékos', $this->pageOf($cookie));
    }

    public function testARevokedInviteOpensNothing(): void
    {
        $code = $this->invite();
        $cookie = $this->signIn();
        preg_match('/name="invite" value="(\w+)"/', $this->pageOf($cookie), $match);
        $this->admin($cookie, 'revoke', ['invite' => $match[1]]);
        $body = json_encode(['invite' => $code]);
        self::assertRefused(403, 'bad-invite', $this->call('POST', '/v1/vault', body: $body));
    }

    private function pageOf(string $cookie): string
    {
        return $this->app->handle(new Request('GET', '/admin', ['cookie' => $cookie]))->body;
    }
}
