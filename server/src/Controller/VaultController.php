<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Http\Request;
use AntWorld\Http\Response;
use AntWorld\Service\SaveService;
use AntWorld\Service\VaultService;
use AntWorld\View\JsonView;

final readonly class VaultController
{
    public function __construct(
        private VaultAccess $access,
        private VaultService $vaults,
        private SaveService $saves,
        private JsonView $view,
    ) {
    }

    /** What a device asks at every start: the newest save, and whether another device plays. */
    public function show(Request $request): Response
    {
        $vault = $this->access->vault($request);
        return $this->view->vault($vault, $this->saves->head($vault), $this->access->device($request));
    }

    public function create(Request $request): Response
    {
        $invite = $request->json()['invite'] ?? '';
        $vault = $this->vaults->open($this->access->tokenHash($request), is_string($invite) ? $invite : '');
        return $this->view->vault($vault, $this->saves->head($vault), $this->access->device($request), 201);
    }

    public function delete(Request $request): Response
    {
        $this->vaults->delete($this->access->vault($request)->id);
        return new Response(204);
    }

    public function lease(Request $request): Response
    {
        $take = ($request->json()['take'] ?? false) === true;
        $this->vaults->lease($this->access->vault($request), $this->access->device($request), $take);
        return $this->show($request);
    }

    public function release(Request $request): Response
    {
        $this->vaults->release($this->access->vault($request), $this->access->device($request));
        return new Response(204);
    }
}
