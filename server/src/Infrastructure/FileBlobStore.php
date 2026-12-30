<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\BlobStore;
use RuntimeException;

/** One folder per vault, one file per save. Both names are the server's own random hex. */
final readonly class FileBlobStore implements BlobStore
{
    public function __construct(private string $root)
    {
    }

    public function put(string $vaultId, string $bytes): string
    {
        $folder = $this->folder($vaultId);
        if (!is_dir($folder) && !mkdir($folder, 0700, true) && !is_dir($folder)) {
            throw new RuntimeException('The storage folder cannot be created');
        }
        $name = bin2hex(random_bytes(16)) . '.bin';
        $partial = "$folder/$name.part";
        // A full disk gives a short write; the half file never gets its final name.
        if (file_put_contents($partial, $bytes) !== strlen($bytes) || !rename($partial, "$folder/$name")) {
            @unlink($partial);
            throw new RuntimeException('The save could not be written');
        }
        return $name;
    }

    public function get(string $vaultId, string $name): ?string
    {
        $file = $this->folder($vaultId) . '/' . $name;
        $bytes = is_file($file) ? file_get_contents($file) : false;
        return $bytes === false ? null : $bytes;
    }

    public function delete(string $vaultId, string $name): void
    {
        $file = $this->folder($vaultId) . '/' . $name;
        if (is_file($file)) {
            unlink($file);
        }
    }

    public function deleteAll(string $vaultId): void
    {
        $folder = $this->folder($vaultId);
        if (!is_dir($folder)) {
            return;
        }
        array_map(unlink(...), $this->files($folder));
        rmdir($folder);
    }

    public function sweep(string $vaultId, array $known, int $olderThan): void
    {
        foreach ($this->files($this->folder($vaultId)) as $file) {
            if (!in_array(basename($file), $known, true) && filemtime($file) * 1000 < $olderThan) {
                unlink($file);
            }
        }
    }

    public function writable(): bool
    {
        return is_dir($this->root) && is_writable($this->root);
    }

    /** @return list<string> */
    private function files(string $folder): array
    {
        return glob("$folder/*") ?: [];
    }

    private function folder(string $vaultId): string
    {
        return "$this->root/$vaultId";
    }
}
