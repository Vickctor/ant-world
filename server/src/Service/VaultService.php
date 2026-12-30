<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Config;
use AntWorld\Model\BlobStore;
use AntWorld\Model\Clock;
use AntWorld\Model\InviteRepository;
use AntWorld\Model\Refusal;
use AntWorld\Model\Refused;
use AntWorld\Model\SaveRepository;
use AntWorld\Model\Transactions;
use AntWorld\Model\Vault;
use AntWorld\Model\VaultRepository;

/** Opening, finding and deleting vaults, and which device plays. */
final readonly class VaultService
{
    public function __construct(
        private VaultRepository $vaults,
        private SaveRepository $saves,
        private InviteRepository $invites,
        private BlobStore $blobs,
        private Transactions $transactions,
        private Clock $clock,
        private Config $config,
    ) {
    }

    public function find(string $tokenHash): ?Vault
    {
        return $this->vaults->findByToken($tokenHash);
    }

    /** Opens a vault for an invite. Asked again with the same token it gives the same vault. */
    public function open(string $tokenHash, string $inviteCode): Vault
    {
        return $this->vaults->findByToken($tokenHash)
            ?? $this->transactions->run(function () use ($tokenHash, $inviteCode): Vault {
                $now = $this->clock->now();
                if (!$this->invites->redeem(InviteCode::hash($inviteCode), $now)) {
                    throw new Refused(Refusal::BadInvite);
                }
                $id = bin2hex(random_bytes(16));
                $this->vaults->create($id, $tokenHash, $now);
                return new Vault($id, 0, null, 0);
            });
    }

    /** The device wants to play; refused while another one does, unless it takes over. */
    public function lease(Vault $vault, string $device, bool $take): void
    {
        $now = $this->clock->now();
        if (!$this->vaults->lease($vault->id, $device, $now, $now + $this->config->leaseMs, $take)) {
            throw new Refused(Refusal::PlayingElsewhere);
        }
        $this->vaults->touch($vault->id, $now);
    }

    public function release(Vault $vault, string $device): void
    {
        $this->vaults->release($vault->id, $device);
    }

    /** Everything the server knows about the player goes: rows first, then the files. */
    public function delete(string $vaultId): void
    {
        $this->transactions->run(function () use ($vaultId): void {
            $this->saves->removeAll($vaultId);
            $this->vaults->delete($vaultId);
        });
        $this->blobs->deleteAll($vaultId);
    }
}
