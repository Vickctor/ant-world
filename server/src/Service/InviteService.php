<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Config;
use AntWorld\Model\Clock;
use AntWorld\Model\Invite;
use AntWorld\Model\InviteRepository;

final readonly class InviteService
{
    public function __construct(
        private InviteRepository $invites,
        private Clock $clock,
        private Config $config,
    ) {
    }

    /** A new code; this is the only time it can be seen. */
    public function create(): string
    {
        $code = InviteCode::random();
        $now = $this->clock->now();
        $this->invites->add(InviteCode::hash($code), $now, $now + $this->config->inviteMs);
        return $code;
    }

    /** @return list<Invite> */
    public function open(): array
    {
        return $this->invites->open($this->clock->now());
    }

    public function revoke(string $codeHash): void
    {
        $this->invites->revoke($codeHash);
    }
}
