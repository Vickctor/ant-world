<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** Keeps the encrypted bytes of the saves. */
interface BlobStore
{
    /** Stores the bytes whole or not at all; gives the name to find them by. */
    public function put(string $vaultId, string $bytes): string;

    public function get(string $vaultId, string $name): ?string;

    public function delete(string $vaultId, string $name): void;

    public function deleteAll(string $vaultId): void;

    /** Removes files that no save names any more. @param list<string> $known */
    public function sweep(string $vaultId, array $known, int $olderThan): void;

    public function writable(): bool;
}
