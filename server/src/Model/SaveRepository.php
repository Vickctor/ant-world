<?php

declare(strict_types=1);

namespace AntWorld\Model;

interface SaveRepository
{
    public function add(string $vaultId, SaveVersion $save): void;

    public function find(string $vaultId, int $revision): ?SaveVersion;

    /** @return list<SaveVersion> newest first */
    public function all(string $vaultId): array;

    public function pin(string $vaultId, int $revision, int $until): void;

    /** @param list<int> $revisions */
    public function remove(string $vaultId, array $revisions): void;

    public function removeAll(string $vaultId): void;

    public function totalBytes(): int;
}
