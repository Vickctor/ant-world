<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Config;
use AntWorld\Http\Request;
use AntWorld\Model\Clock;

/** The owner's sign-in: a signed cookie that runs out in an hour, with nothing stored for it. */
final readonly class AdminSession
{
    private const COOKIE = 'antworld_admin';
    private const LIFETIME_MS = 3_600_000;

    public function __construct(private Config $config, private Clock $clock)
    {
    }

    /** The cookie to set, or null for a wrong key. */
    public function open(string $key): ?string
    {
        if (!hash_equals($this->config->adminKey, $key)) {
            return null;
        }
        $until = (string) ($this->clock->now() + self::LIFETIME_MS);
        return $this->cookie($until . '.' . $this->sign("session.$until"), self::LIFETIME_MS / 1000);
    }

    public function close(): string
    {
        return $this->cookie('', 0);
    }

    public function valid(Request $request): bool
    {
        [$until, $signature] = explode('.', $this->read($request), 2) + ['', ''];
        return ctype_digit($until)
            && hash_equals($this->sign("session.$until"), $signature)
            && (int) $until > $this->clock->now();
    }

    /** Goes into every form, so another site cannot send one in the owner's name. */
    public function formToken(Request $request): string
    {
        return $this->sign('form.' . $this->read($request));
    }

    public function validForm(Request $request): bool
    {
        return $this->valid($request)
            && hash_equals($this->formToken($request), $request->form['token'] ?? '');
    }

    private function read(Request $request): string
    {
        $pattern = '/(?:^|;\s*)' . self::COOKIE . '=([^;]*)/';
        return preg_match($pattern, $request->header('cookie'), $match) ? $match[1] : '';
    }

    private function sign(string $text): string
    {
        return hash_hmac('sha256', $text, $this->config->adminKey);
    }

    private function cookie(string $value, int $seconds): string
    {
        return self::COOKIE . "=$value; Max-Age=$seconds; Path=/; Secure; HttpOnly; SameSite=Strict";
    }
}
