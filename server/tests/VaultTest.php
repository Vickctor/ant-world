<?php

declare(strict_types=1);

namespace AntWorld\Tests;

final class VaultTest extends ServerTestCase
{
    public function testAnInviteOpensOneVault(): void
    {
        $body = json_encode(['invite' => $this->invite()]);
        $first = $this->call('POST', '/v1/vault', body: $body);
        self::assertSame(201, $first->status);
        self::assertNull(self::data($first)['head']);

        $other = $this->call('POST', '/v1/vault', body: $body, token: self::token('someone else'));
        self::assertRefused(403, 'bad-invite', $other);
    }

    public function testAskingAgainAfterALostAnswerGivesTheSameVault(): void
    {
        $body = json_encode(['invite' => $this->invite()]);
        $this->call('POST', '/v1/vault', body: $body);
        self::assertSame(201, $this->call('POST', '/v1/vault', body: $body)->status);
    }

    public function testTheInviteMayBeTypedLoosely(): void
    {
        $typed = strtolower(strtr($this->invite(), ['-' => ' ', '0' => 'o', '1' => 'l']));
        self::assertSame(201, $this->call('POST', '/v1/vault', body: json_encode(['invite' => $typed]))->status);
    }

    public function testAnInviteRunsOutInAWeek(): void
    {
        $body = json_encode(['invite' => $this->invite()]);
        $this->clock->wait(7 * 86_400);
        self::assertRefused(403, 'bad-invite', $this->call('POST', '/v1/vault', body: $body));
    }

    public function testWithoutTheRightTokenNothingIsShown(): void
    {
        $this->openVault();
        self::assertRefused(401, 'no-such-vault', $this->call('GET', '/v1/vault', token: self::token('other')));
        self::assertRefused(401, 'no-token', $this->call('GET', '/v1/vault', token: 'short'));
    }

    public function testOneDevicePlaysAtATime(): void
    {
        $this->openVault();
        self::assertSame(200, $this->call('POST', '/v1/lease', body: '{}')->status);

        self::assertTrue(self::data($this->call('GET', '/v1/vault', self::LAPTOP))['playingElsewhere']);
        self::assertRefused(423, 'playing-elsewhere', $this->call('POST', '/v1/lease', self::LAPTOP, '{}'));

        self::assertSame(200, $this->call('POST', '/v1/lease', self::LAPTOP, '{"take":true}')->status);
        self::assertRefused(423, 'playing-elsewhere', $this->upload(0, 'late'));
    }

    public function testALeaseEndsWhenGivenBackOrAfterAWhile(): void
    {
        $this->openVault();
        $this->call('POST', '/v1/lease', body: '{}');
        $this->call('DELETE', '/v1/lease', self::LAPTOP); // Not this device's to give back.
        self::assertSame(423, $this->call('POST', '/v1/lease', self::LAPTOP, '{}')->status);
        $this->call('DELETE', '/v1/lease');
        self::assertSame(200, $this->call('POST', '/v1/lease', self::LAPTOP, '{}')->status);

        $this->clock->wait(12 * 60);
        self::assertSame(200, $this->call('POST', '/v1/lease', body: '{}')->status);
    }

    public function testDeletingLeavesNothingBehind(): void
    {
        $this->openVault();
        $this->upload(0, 'secret');
        self::assertCount(1, glob($this->folder . '/storage/*/*'));

        self::assertSame(204, $this->call('DELETE', '/v1/vault')->status);
        self::assertSame([], glob($this->folder . '/storage/*'));
        self::assertSame(401, $this->call('GET', '/v1/vault')->status);
    }
}
