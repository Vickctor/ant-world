<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** A save as a device sends it. */
final readonly class Upload
{
    public function __construct(
        public string $device,
        /** The revision the device built on; the head must still be this one. */
        public int $baseRevision,
        public int $savedAt,
        public string $bytes,
        /** The base lost a conflict: keep it longer. */
        public bool $pinBase = false,
    ) {
    }
}
