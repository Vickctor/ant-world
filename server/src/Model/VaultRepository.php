<?php

declare(strict_types=1);

namespace AntWorld\Model;

interface VaultRepository
{
    public function findByToken(string $tokenHash): ?Vault;

    public function create(string $id, string $tokenHash, int $now): void;

    /**
     * Gives the right to play to the device, unless another one holds it. With `$take` it is
     * taken over. False when another device keeps it.
     */
    public function lease(string $id, string $device, int $now, int $until, bool $take): bool;

    public function release(string $id, string $device): void;

    /** Moves the head on only if it is still at `$base`; false when another save came first. */
    public function advance(string $id, int $base, int $now): bool;

    public function touch(string $id, int $now): void;

    public function delete(string $id): void;

    /** @return list<string> ids of the vaults not used since then */
    public function unusedSince(int $time): array;

    public function count(): int;
}
