<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\Vault;
use AntWorld\Model\VaultRepository;

final readonly class SqlVaultRepository implements VaultRepository
{
    public function __construct(private Database $db)
    {
    }

    public function findByToken(string $tokenHash): ?Vault
    {
        $row = $this->db->row(
            'SELECT id, head_revision, lease_device, lease_until
             FROM antworld_vaults WHERE token_hash = :hash',
            ['hash' => $tokenHash],
        );
        return $row === null ? null : new Vault(
            id: $row['id'],
            headRevision: (int) $row['head_revision'],
            leaseDevice: $row['lease_device'],
            leaseUntil: (int) $row['lease_until'],
        );
    }

    public function create(string $id, string $tokenHash, int $now): void
    {
        $this->db->execute(
            'INSERT INTO antworld_vaults (id, token_hash, created_at, seen_at)
             VALUES (:id, :hash, :created, :seen)',
            ['id' => $id, 'hash' => $tokenHash, 'created' => $now, 'seen' => $now],
        );
    }

    public function lease(string $id, string $device, int $now, int $until, bool $take): bool
    {
        $sql = 'UPDATE antworld_vaults SET lease_device = :device, lease_until = :until WHERE id = :id';
        $values = ['device' => $device, 'until' => $until, 'id' => $id];
        if (!$take) {
            $sql .= ' AND (lease_device IS NULL OR lease_device = :same OR lease_until <= :now)';
            $values += ['same' => $device, 'now' => $now];
        }
        return $this->db->execute($sql, $values) === 1;
    }

    public function release(string $id, string $device): void
    {
        $this->db->execute(
            'UPDATE antworld_vaults SET lease_device = NULL, lease_until = 0
             WHERE id = :id AND lease_device = :device',
            ['id' => $id, 'device' => $device],
        );
    }

    public function advance(string $id, int $base, int $now): bool
    {
        return $this->db->execute(
            'UPDATE antworld_vaults SET head_revision = :next, seen_at = :now
             WHERE id = :id AND head_revision = :base',
            ['next' => $base + 1, 'now' => $now, 'id' => $id, 'base' => $base],
        ) === 1;
    }

    public function touch(string $id, int $now): void
    {
        $this->db->execute(
            'UPDATE antworld_vaults SET seen_at = :now WHERE id = :id',
            ['now' => $now, 'id' => $id],
        );
    }

    public function delete(string $id): void
    {
        $this->db->execute('DELETE FROM antworld_vaults WHERE id = :id', ['id' => $id]);
    }

    public function unusedSince(int $time): array
    {
        $rows = $this->db->rows(
            'SELECT id FROM antworld_vaults WHERE seen_at < :time',
            ['time' => $time],
        );
        return array_column($rows, 'id');
    }

    public function count(): int
    {
        return (int) ($this->db->row('SELECT COUNT(*) AS n FROM antworld_vaults')['n'] ?? 0);
    }
}
