<?php

declare(strict_types=1);

namespace AntWorld;

use InvalidArgumentException;

/** What the owner sets in config.php, and the server's fixed limits. */
final readonly class Config
{
    private const MIN_ADMIN_KEY = 24;

    /** @param list<string> $allowedOrigins */
    public function __construct(
        public string $dsn,
        public string $dbUser,
        public string $dbPassword,
        public string $adminKey,
        public array $allowedOrigins,
        public string $storageDir,
        public bool $requireHttps = true,
        /** A save is about 300 KB (ADR-0018); this leaves room for ten times that. */
        public int $maxSaveBytes = 3_000_000,
        public int $minUploadGapMs = 5_000,
        public int $leaseMs = 12 * 60_000,
        public int $inviteMs = 7 * 86_400_000,
        public int $inactiveMs = 365 * 86_400_000,
    ) {
        if (strlen($adminKey) < self::MIN_ADMIN_KEY) {
            throw new InvalidArgumentException('admin_key must be at least 24 characters');
        }
    }

    /** @param array<string, mixed> $raw */
    public static function fromArray(array $raw): self
    {
        return new self(
            dsn: (string) $raw['dsn'],
            dbUser: (string) $raw['db_user'],
            dbPassword: (string) $raw['db_password'],
            adminKey: (string) $raw['admin_key'],
            allowedOrigins: array_values($raw['allowed_origins']),
            storageDir: (string) $raw['storage_dir'],
            requireHttps: (bool) ($raw['require_https'] ?? true),
        );
    }
}
