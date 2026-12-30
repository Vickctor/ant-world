<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** One stored save, without its bytes. */
final readonly class SaveVersion
{
    public function __construct(
        public int $revision,
        /** When the game wrote it, by the server's clock as the client estimates it. */
        public int $savedAt,
        public int $storedAt,
        public string $device,
        public int $bytes,
        public string $digest,
        public string $blob,
        /** The losing side of a conflict is kept until then. */
        public int $pinnedUntil = 0,
    ) {
    }
}
