<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Http\HttpError;
use AntWorld\Http\Request;
use AntWorld\Http\Response;
use AntWorld\Model\Upload;
use AntWorld\Service\Housekeeper;
use AntWorld\Service\SaveService;
use AntWorld\View\JsonView;

final readonly class SaveController
{
    public function __construct(
        private VaultAccess $access,
        private SaveService $saves,
        private Housekeeper $housekeeper,
        private JsonView $view,
    ) {
    }

    public function index(Request $request): Response
    {
        return $this->view->saves($this->saves->versions($this->access->vault($request)));
    }

    public function show(Request $request, int $revision): Response
    {
        $vault = $this->access->vault($request);
        $save = $this->saves->version($vault, $revision);
        return new Response(200, $this->saves->bytes($vault, $save), [
            'Content-Type' => 'application/octet-stream',
            'Content-Length' => (string) $save->bytes,
            'X-Revision' => (string) $save->revision,
            'X-Saved-At' => (string) $save->savedAt,
        ]);
    }

    public function store(Request $request): Response
    {
        $vault = $this->access->vault($request);
        $save = $this->saves->store($vault, $this->uploadOf($request));
        $this->housekeeper->afterUpload($vault);
        return $this->view->save($save, 201);
    }

    private function uploadOf(Request $request): Upload
    {
        if ($request->tooLarge) {
            throw new HttpError(413, 'too-large');
        }
        // A connection that broke off leaves a short body; it must not become a save.
        if ($request->body === '' || $request->intHeader('content-length') !== strlen($request->body)) {
            throw new HttpError(400, 'incomplete');
        }
        return new Upload(
            device: $this->access->device($request),
            baseRevision: $request->intHeader('x-base-revision'),
            savedAt: $request->intHeader('x-saved-at'),
            bytes: $request->body,
            pinBase: $request->header('x-pin-base') === '1',
        );
    }
}
