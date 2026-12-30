<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\SaveRepository;
use AntWorld\Model\SaveVersion;

final readonly class SqlSaveRepository implements SaveRepository
{
    public function __construct(private Database $db)
    {
    }

    public function add(string $vaultId, SaveVersion $save): void
    {
        $this->db->execute(
            'INSERT INTO antworld_saves
             (vault_id, revision, saved_at, stored_at, device, bytes, digest, blob_name, pinned_until)
             VALUES (:vault, :revision, :saved, :stored, :device, :bytes, :digest, :blob, :pinned)',
            [
                'vault' => $vaultId,
                'revision' => $save->revision,
                'saved' => $save->savedAt,
                'stored' => $save->storedAt,
                'device' => $save->device,
                'bytes' => $save->bytes,
                'digest' => $save->digest,
                'blob' => $save->blob,
                'pinned' => $save->pinnedUntil,
            ],
        );
    }

    public function find(string $vaultId, int $revision): ?SaveVersion
    {
        $row = $this->db->row(
            'SELECT * FROM antworld_saves WHERE vault_id = :vault AND revision = :revision',
            ['vault' => $vaultId, 'revision' => $revision],
        );
        return $row === null ? null : self::toSave($row);
    }

    public function all(string $vaultId): array
    {
        $rows = $this->db->rows(
            'SELECT * FROM antworld_saves WHERE vault_id = :vault ORDER BY revision DESC',
            ['vault' => $vaultId],
        );
        return array_map(self::toSave(...), $rows);
    }

    public function pin(string $vaultId, int $revision, int $until): void
    {
        $this->db->execute(
            'UPDATE antworld_saves SET pinned_until = :until
             WHERE vault_id = :vault AND revision = :revision',
            ['until' => $until, 'vault' => $vaultId, 'revision' => $revision],
        );
    }

    public function remove(string $vaultId, array $revisions): void
    {
        foreach ($revisions as $revision) {
            $this->db->execute(
                'DELETE FROM antworld_saves WHERE vault_id = :vault AND revision = :revision',
                ['vault' => $vaultId, 'revision' => $revision],
            );
        }
    }

    public function removeAll(string $vaultId): void
    {
        $this->db->execute('DELETE FROM antworld_saves WHERE vault_id = :vault', ['vault' => $vaultId]);
    }

    public function totalBytes(): int
    {
        return (int) ($this->db->row('SELECT SUM(bytes) AS n FROM antworld_saves')['n'] ?? 0);
    }

    /** @param array<string, mixed> $row */
    private static function toSave(array $row): SaveVersion
    {
        return new SaveVersion(
            revision: (int) $row['revision'],
            savedAt: (int) $row['saved_at'],
            storedAt: (int) $row['stored_at'],
            device: $row['device'],
            bytes: (int) $row['bytes'],
            digest: $row['digest'],
            blob: $row['blob_name'],
            pinnedUntil: (int) $row['pinned_until'],
        );
    }
}
