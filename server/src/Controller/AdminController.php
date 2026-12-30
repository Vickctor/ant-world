<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Http\HttpError;
use AntWorld\Http\Request;
use AntWorld\Http\Response;
use AntWorld\Service\InviteService;
use AntWorld\Service\ServerStatus;
use AntWorld\View\AdminView;

/** The owner's page: the state of the server, installing it, and the invites. */
final readonly class AdminController
{
    public function __construct(
        private AdminSession $session,
        private ServerStatus $status,
        private InviteService $invites,
        private AdminView $view,
    ) {
    }

    public function show(Request $request): Response
    {
        return $this->session->valid($request) ? $this->page($request) : $this->view->login(false);
    }

    public function login(Request $request): Response
    {
        $cookie = $this->session->open($request->form['key'] ?? '');
        return $cookie === null
            ? $this->view->login(true)
            : $this->back()->with(['Set-Cookie' => $cookie]);
    }

    public function logout(Request $request): Response
    {
        $this->check($request);
        return $this->back()->with(['Set-Cookie' => $this->session->close()]);
    }

    public function install(Request $request): Response
    {
        $this->check($request);
        $this->status->install();
        return $this->back();
    }

    /** Answers with the page itself: the code is shown once, and is stored nowhere. */
    public function invite(Request $request): Response
    {
        $this->check($request);
        return $this->page($request, $this->invites->create());
    }

    public function revoke(Request $request): Response
    {
        $this->check($request);
        $this->invites->revoke($request->form['invite'] ?? '');
        return $this->back();
    }

    private function page(Request $request, ?string $newCode = null): Response
    {
        $status = $this->status->read();
        return $this->view->page(
            $status,
            $status->ready() ? $this->invites->open() : [],
            $this->session->formToken($request),
            $newCode,
        );
    }

    private function check(Request $request): void
    {
        if (!$this->session->validForm($request)) {
            throw new HttpError(403, 'signed-out');
        }
    }

    private function back(): Response
    {
        return new Response(303, '', ['Location' => '../admin']);
    }
}
