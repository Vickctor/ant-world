<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** One player's store of encrypted saves. The server knows neither the player nor the key. */
final readonly class Vault
{
    public function __construct(
        public string $id,
        /** The newest save's revision; 0 before the first. */
        public int $headRevision,
        /** The device that plays now, and until when it holds the right. */
        public ?string $leaseDevice,
        public int $leaseUntil,
    ) {
    }

    /** Whether another device is playing. */
    public function heldByOther(string $device, int $now): bool
    {
        return $this->leaseDevice !== null
            && $this->leaseDevice !== $device
            && $this->leaseUntil > $now;
    }
}
