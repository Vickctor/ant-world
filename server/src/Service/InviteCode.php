<?php

declare(strict_types=1);

namespace AntWorld\Service;

/** Invite codes people can type: 80 random bits as XXXX-XXXX-XXXX-XXXX, without I, L, O and U. */
final class InviteCode
{
    private const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    private const LENGTH = 16;

    public static function random(): string
    {
        $code = '';
        for ($i = 0; $i < self::LENGTH; $i++) {
            $code .= self::ALPHABET[random_int(0, 31)];
        }
        return implode('-', str_split($code, 4));
    }

    /** The same for every way of typing the code. */
    public static function hash(string $typed): string
    {
        $plain = preg_replace('/[^0-9A-Z]/', '', strtoupper($typed));
        return hash('sha256', strtr((string) $plain, ['O' => '0', 'I' => '1', 'L' => '1']));
    }
}
