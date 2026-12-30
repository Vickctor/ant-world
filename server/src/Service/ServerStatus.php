<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Infrastructure\Schema;
use AntWorld\Model\BlobStore;
use AntWorld\Model\SaveRepository;
use AntWorld\Model\VaultRepository;
use PDOException;

/** What the owner needs to know after uploading the server, and the installing itself. */
final readonly class ServerStatus
{
    public function __construct(
        private Schema $schema,
        private VaultRepository $vaults,
        private SaveRepository $saves,
        private BlobStore $blobs,
    ) {
    }

    public function read(): StatusReport
    {
        $version = $this->schemaVersion();
        $installed = $version !== null && $version > 0;
        return new StatusReport(
            phpVersion: PHP_VERSION,
            storageWritable: $this->blobs->writable(),
            databaseReached: $version !== null,
            schemaVersion: $version ?? 0,
            latestSchema: Schema::latest(),
            vaults: $installed ? $this->vaults->count() : 0,
            bytes: $installed ? $this->saves->totalBytes() : 0,
        );
    }

    public function install(): void
    {
        $this->schema->upgrade();
    }

    private function schemaVersion(): ?int
    {
        try {
            return $this->schema->version();
        } catch (PDOException $error) {
            error_log('ant-world database: ' . $error->getMessage());
            return null;
        }
    }
}
