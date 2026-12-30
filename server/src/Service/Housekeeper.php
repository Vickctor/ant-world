<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Config;
use AntWorld\Model\BlobStore;
use AntWorld\Model\Clock;
use AntWorld\Model\InviteRepository;
use AntWorld\Model\MetaStore;
use AntWorld\Model\SaveRepository;
use AntWorld\Model\SaveVersion;
use AntWorld\Model\Vault;
use AntWorld\Model\VaultRepository;
use Throwable;

/**
 * Cleans up after an upload, so no cron is needed: the vault's old saves every time, the old
 * invites and the vaults nobody uses once a day. The save is stored by then, so a failure here
 * is only logged.
 */
final readonly class Housekeeper
{
    private const DAY_MS = 86_400_000;
    private const STRAY_MS = 3_600_000;

    public function __construct(
        private VaultRepository $vaults,
        private SaveRepository $saves,
        private InviteRepository $invites,
        private BlobStore $blobs,
        private MetaStore $meta,
        private VaultService $vaultService,
        private Retention $retention,
        private Clock $clock,
        private Config $config,
    ) {
    }

    public function afterUpload(Vault $vault): void
    {
        try {
            $this->prune($vault);
            $this->daily();
        } catch (Throwable $error) {
            error_log('ant-world cleaning: ' . $error->getMessage());
        }
    }

    private function prune(Vault $vault): void
    {
        $now = $this->clock->now();
        $all = $this->saves->all($vault->id);
        $expired = $this->retention->expired($all, $now);
        $this->saves->remove(
            $vault->id,
            array_map(static fn (SaveVersion $save): int => $save->revision, $expired),
        );
        foreach ($expired as $save) {
            $this->blobs->delete($vault->id, $save->blob);
        }
        // Files left behind by a request that died before its row was stored.
        $names = array_map(static fn (SaveVersion $save): string => $save->blob, $all);
        $this->blobs->sweep($vault->id, $names, $now - self::STRAY_MS);
    }

    private function daily(): void
    {
        $now = $this->clock->now();
        if ($now - $this->meta->get('cleaned_at') < self::DAY_MS) {
            return;
        }
        $this->meta->set('cleaned_at', $now);
        $this->invites->removeExpired($now);
        foreach ($this->vaults->unusedSince($now - $this->config->inactiveMs) as $id) {
            $this->vaultService->delete($id);
        }
    }
}
