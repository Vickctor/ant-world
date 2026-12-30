<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Http\HttpError;
use AntWorld\Http\Request;
use AntWorld\Model\Vault;
use AntWorld\Service\VaultService;

/** Reads from a request which vault and which device it speaks for. */
final readonly class VaultAccess
{
    public function __construct(private VaultService $vaults)
    {
    }

    public function vault(Request $request): Vault
    {
        return $this->vaults->find($this->tokenHash($request)) ?? throw new HttpError(401, 'no-such-vault');
    }

    /** The token is 256 random bits, so a plain hash is enough to keep it from a stolen database. */
    public function tokenHash(Request $request): string
    {
        if (!preg_match('/^Bearer ([A-Za-z0-9_-]{43})$/D', $request->header('authorization'), $match)) {
            throw new HttpError(401, 'no-token');
        }
        return hash('sha256', $match[1]);
    }

    /** A random number the browser made up for itself. */
    public function device(Request $request): string
    {
        $device = $request->header('x-device');
        return preg_match('/^[0-9a-f]{32}$/D', $device) ? $device : throw new HttpError(400, 'bad-device');
    }
}
