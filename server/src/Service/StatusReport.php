<?php

declare(strict_types=1);

namespace AntWorld\Service;

final readonly class StatusReport
{
    public function __construct(
        public string $phpVersion,
        public bool $storageWritable,
        public bool $databaseReached,
        public int $schemaVersion,
        public int $latestSchema,
        public int $vaults,
        public int $bytes,
    ) {
    }

    public function needsInstall(): bool
    {
        return $this->databaseReached && $this->schemaVersion < $this->latestSchema;
    }

    public function ready(): bool
    {
        return $this->storageWritable && $this->databaseReached && !$this->needsInstall();
    }
}
