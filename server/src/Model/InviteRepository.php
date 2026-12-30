<?php

declare(strict_types=1);

namespace AntWorld\Model;

interface InviteRepository
{
    public function add(string $codeHash, int $now, int $expiresAt): void;

    /** Uses the invite up; false when it is unknown, used or too old. */
    public function redeem(string $codeHash, int $now): bool;

    /** @return list<Invite> newest first */
    public function open(int $now): array;

    public function revoke(string $codeHash): void;

    public function removeExpired(int $now): void;
}
