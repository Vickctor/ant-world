<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** An invitation that nobody has used yet. The code itself is never stored, only its hash. */
final readonly class Invite
{
    public function __construct(
        public string $codeHash,
        public int $createdAt,
        public int $expiresAt,
    ) {
    }
}
