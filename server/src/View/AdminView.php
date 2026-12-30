<?php

declare(strict_types=1);

namespace AntWorld\View;

use AntWorld\Http\Response;
use AntWorld\Model\Invite;
use AntWorld\Service\StatusReport;

/** The owner's page. The texts are in the templates, in Hungarian. */
final class AdminView
{
    public function login(bool $wrongKey): Response
    {
        return $this->html($wrongKey ? 403 : 200, 'login', ['wrongKey' => $wrongKey]);
    }

    /** @param list<Invite> $invites */
    public function page(StatusReport $status, array $invites, string $token, ?string $newCode): Response
    {
        return $this->html(200, 'admin', [
            'status' => $status,
            'invites' => $invites,
            'token' => $token,
            'newCode' => $newCode,
        ]);
    }

    /** @param array<string, mixed> $data */
    private function html(int $status, string $template, array $data): Response
    {
        $render = static function (string $file) use ($data): string {
            extract($data);
            ob_start();
            require $file;
            return (string) ob_get_clean();
        };
        $content = $render(__DIR__ . "/templates/$template.php");
        return new Response($status, $content, [
            'Content-Type' => 'text/html; charset=utf-8',
            'Content-Security-Policy' =>
                "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        ]);
    }
}
