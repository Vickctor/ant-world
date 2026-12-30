<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Config;
use AntWorld\Model\BlobStore;
use AntWorld\Model\Clock;
use AntWorld\Model\Refusal;
use AntWorld\Model\Refused;
use AntWorld\Model\SaveRepository;
use AntWorld\Model\SaveVersion;
use AntWorld\Model\Transactions;
use AntWorld\Model\Upload;
use AntWorld\Model\Vault;
use AntWorld\Model\VaultRepository;
use Throwable;

/** Stores and reads saves. A save is stored whole or not at all, and never replaces another. */
final readonly class SaveService
{
    private const PIN_MS = 30 * 86_400_000;

    public function __construct(
        private VaultRepository $vaults,
        private SaveRepository $saves,
        private BlobStore $blobs,
        private Transactions $transactions,
        private Clock $clock,
        private Config $config,
    ) {
    }

    public function head(Vault $vault): ?SaveVersion
    {
        return $vault->headRevision === 0 ? null : $this->saves->find($vault->id, $vault->headRevision);
    }

    /** @return list<SaveVersion> newest first */
    public function versions(Vault $vault): array
    {
        return $this->saves->all($vault->id);
    }

    public function version(Vault $vault, int $revision): SaveVersion
    {
        return $this->saves->find($vault->id, $revision) ?? throw new Refused(Refusal::NoSuchSave);
    }

    public function bytes(Vault $vault, SaveVersion $save): string
    {
        return $this->blobs->get($vault->id, $save->blob) ?? throw new Refused(Refusal::NoSuchSave);
    }

    public function store(Vault $vault, Upload $upload): SaveVersion
    {
        $now = $this->clock->now();
        $head = $this->head($vault);
        $digest = hash('sha256', $upload->bytes);
        if ($head?->digest === $digest) {
            return $head; // Sent again, because the first answer was lost on the way.
        }
        if (!$this->vaults->lease($vault->id, $upload->device, $now, $now + $this->config->leaseMs, false)) {
            throw new Refused(Refusal::PlayingElsewhere);
        }
        if ($upload->baseRevision !== $vault->headRevision) {
            throw new Refused(Refusal::NewerSave);
        }
        $this->checkGap($head, $upload, $now);

        $save = new SaveVersion(
            revision: $upload->baseRevision + 1,
            savedAt: $upload->savedAt,
            storedAt: $now,
            device: $upload->device,
            bytes: strlen($upload->bytes),
            digest: $digest,
            blob: $this->blobs->put($vault->id, $upload->bytes),
        );
        $this->commit($vault, $upload, $save);
        return $save;
    }

    private function checkGap(?SaveVersion $head, Upload $upload, int $now): void
    {
        if ($head === null || $head->device !== $upload->device) {
            return;
        }
        $waitMs = $head->storedAt + $this->config->minUploadGapMs - $now;
        if ($waitMs > 0) {
            throw new Refused(Refusal::TooOften, ['retryAfterMs' => $waitMs]);
        }
    }

    /** The file is there already; without its row it is taken away again. */
    private function commit(Vault $vault, Upload $upload, SaveVersion $save): void
    {
        try {
            $this->transactions->run(function () use ($vault, $upload, $save): void {
                if (!$this->vaults->advance($vault->id, $upload->baseRevision, $save->storedAt)) {
                    throw new Refused(Refusal::NewerSave);
                }
                $this->saves->add($vault->id, $save);
                if ($upload->pinBase) {
                    $this->saves->pin($vault->id, $upload->baseRevision, $save->storedAt + self::PIN_MS);
                }
            });
        } catch (Throwable $error) {
            $this->blobs->delete($vault->id, $save->blob);
            throw $error;
        }
    }
}
