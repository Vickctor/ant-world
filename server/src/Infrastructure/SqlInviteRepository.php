<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\Invite;
use AntWorld\Model\InviteRepository;

final readonly class SqlInviteRepository implements InviteRepository
{
    public function __construct(private Database $db)
    {
    }

    public function add(string $codeHash, int $now, int $expiresAt): void
    {
        $this->db->execute(
            'INSERT INTO antworld_invites (code_hash, created_at, expires_at)
             VALUES (:hash, :created, :expires)',
            ['hash' => $codeHash, 'created' => $now, 'expires' => $expiresAt],
        );
    }

    public function redeem(string $codeHash, int $now): bool
    {
        // One statement, so two devices cannot use the same invite.
        return $this->db->execute(
            'DELETE FROM antworld_invites WHERE code_hash = :hash AND expires_at > :now',
            ['hash' => $codeHash, 'now' => $now],
        ) === 1;
    }

    public function open(int $now): array
    {
        $rows = $this->db->rows(
            'SELECT * FROM antworld_invites WHERE expires_at > :now ORDER BY created_at DESC',
            ['now' => $now],
        );
        return array_map(
            static fn (array $row): Invite => new Invite(
                $row['code_hash'],
                (int) $row['created_at'],
                (int) $row['expires_at'],
            ),
            $rows,
        );
    }

    public function revoke(string $codeHash): void
    {
        $this->db->execute('DELETE FROM antworld_invites WHERE code_hash = :hash', ['hash' => $codeHash]);
    }

    public function removeExpired(int $now): void
    {
        $this->db->execute('DELETE FROM antworld_invites WHERE expires_at <= :now', ['now' => $now]);
    }
}
