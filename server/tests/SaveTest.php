<?php

declare(strict_types=1);

namespace AntWorld\Tests;

final class SaveTest extends ServerTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->openVault();
    }

    public function testASaveComesBackByteForByte(): void
    {
        $bytes = random_bytes(900);
        self::assertSame(1, self::data($this->upload(0, $bytes))['head']['revision']);

        $head = self::data($this->call('GET', '/v1/vault', self::LAPTOP))['head'];
        self::assertSame([1, 900], [$head['revision'], $head['bytes']]);
        self::assertSame($bytes, $this->call('GET', '/v1/saves/1', self::LAPTOP)->body);
    }

    public function testAnOlderDeviceCannotWriteOverANewerSave(): void
    {
        $this->upload(0, 'one');
        $this->clock->wait(60);
        $this->upload(1, 'two');
        $this->clock->wait(20 * 60);

        self::assertRefused(409, 'newer-save', $this->upload(1, 'stale', self::LAPTOP));
        self::assertSame('two', $this->call('GET', '/v1/saves/2')->body);
        self::assertCount(2, glob($this->folder . '/storage/*/*'));
    }

    public function testALostAnswerDoesNotStoreTheSaveTwice(): void
    {
        $this->upload(0, 'one');
        $again = $this->upload(0, 'one');
        self::assertSame(1, self::data($again)['head']['revision']);
        self::assertCount(1, self::data($this->call('GET', '/v1/saves'))['saves']);
    }

    public function testABrokenOffOrTooLargeUploadIsRefused(): void
    {
        self::assertRefused(400, 'incomplete', $this->upload(0, 'half', headers: ['content-length' => '900']));
        self::assertRefused(400, 'incomplete', $this->upload(0, ''));
        self::assertRefused(400, 'bad-header', $this->upload(0, 'x', headers: ['x-saved-at' => '-1']));
        self::assertNull(self::data($this->call('GET', '/v1/vault'))['head']);
    }

    public function testUploadsNeedAFewSecondsBetweenThem(): void
    {
        $this->upload(0, 'one');
        $this->clock->wait(1);
        $response = $this->upload(1, 'two');
        self::assertRefused(429, 'too-often', $response);
        self::assertSame('4', $response->headers['Retry-After']);
        $this->clock->wait(4);
        self::assertSame(201, $this->upload(1, 'two')->status);
    }

    public function testKeepsTheNewestThreeAndTheLastOfEachDay(): void
    {
        $revision = 0;
        for ($day = 0; $day < 10; $day++) {
            for ($i = 0; $i < 5; $i++) {
                self::assertSame(201, $this->upload($revision, "day $day save $i")->status);
                $revision++;
                $this->clock->wait(600);
            }
            $this->clock->wait(86_400 - 5 * 600);
        }
        $kept = array_column(self::data($this->call('GET', '/v1/saves'))['saves'], 'revision');
        self::assertSame([50, 49, 48, 45, 40, 35, 30, 25, 20], $kept);
        self::assertCount(count($kept), glob($this->folder . '/storage/*/*'));
    }

    public function testTheLosingSideOfAConflictIsKeptForAMonth(): void
    {
        $this->upload(0, 'laptop state', self::LAPTOP);
        $this->clock->wait(20 * 60);
        $this->upload(1, 'phone state', headers: ['x-pin-base' => '1']);
        $this->playDays(20, from: 2);
        self::assertSame('laptop state', $this->call('GET', '/v1/saves/1')->body);
        $this->playDays(11, from: 22);
        self::assertRefused(404, 'no-such-save', $this->call('GET', '/v1/saves/1'));
    }

    public function testAVaultUnusedForAYearIsForgotten(): void
    {
        $this->upload(0, 'one');
        $this->clock->wait(366 * 86_400);
        $token = self::token('active');
        $this->call('POST', '/v1/vault', body: json_encode(['invite' => $this->invite()]), token: $token);
        $this->app->handle(new \AntWorld\Http\Request('PUT', '/v1/saves', [
            'authorization' => "Bearer $token",
            'x-device' => self::PHONE,
            'content-length' => '1',
            'x-base-revision' => '0',
            'x-saved-at' => '1',
        ], 'x'));
        self::assertSame(401, $this->call('GET', '/v1/vault')->status);
        self::assertCount(1, glob($this->folder . '/storage/*'));
    }

    private function playDays(int $days, int $from): void
    {
        for ($i = 0; $i < $days; $i++) {
            $this->clock->wait(86_400);
            self::assertSame(201, $this->upload($from + $i, "day $from+$i")->status);
        }
    }
}
