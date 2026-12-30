<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use PDOException;

/** Creates and upgrades the tables. A step that has been released is never changed. */
final readonly class Schema
{
    private const STEPS = [
        1 => [
            'CREATE TABLE antworld_vaults (
                id CHAR(32) NOT NULL PRIMARY KEY,
                token_hash CHAR(64) NOT NULL UNIQUE,
                head_revision INT NOT NULL DEFAULT 0,
                lease_device CHAR(32) NULL,
                lease_until BIGINT NOT NULL DEFAULT 0,
                created_at BIGINT NOT NULL,
                seen_at BIGINT NOT NULL
            )',
            'CREATE TABLE antworld_saves (
                vault_id CHAR(32) NOT NULL,
                revision INT NOT NULL,
                saved_at BIGINT NOT NULL,
                stored_at BIGINT NOT NULL,
                device CHAR(32) NOT NULL,
                bytes INT NOT NULL,
                digest CHAR(64) NOT NULL,
                blob_name CHAR(36) NOT NULL,
                pinned_until BIGINT NOT NULL DEFAULT 0,
                PRIMARY KEY (vault_id, revision)
            )',
            'CREATE TABLE antworld_invites (
                code_hash CHAR(64) NOT NULL PRIMARY KEY,
                created_at BIGINT NOT NULL,
                expires_at BIGINT NOT NULL
            )',
            'CREATE TABLE antworld_meta (
                name VARCHAR(40) NOT NULL PRIMARY KEY,
                number BIGINT NOT NULL
            )',
        ],
    ];

    public function __construct(private Database $db, private Meta $meta)
    {
    }

    public static function latest(): int
    {
        return array_key_last(self::STEPS);
    }

    /** 0 where nothing is installed yet. */
    public function version(): int
    {
        $this->db->connect();
        try {
            return $this->meta->get('schema');
        } catch (PDOException) {
            return 0;
        }
    }

    public function upgrade(): void
    {
        $from = $this->version();
        foreach (self::STEPS as $version => $statements) {
            if ($version <= $from) {
                continue;
            }
            foreach ($statements as $sql) {
                $this->db->execute($sql);
            }
            $this->meta->set('schema', $version);
        }
    }
}
