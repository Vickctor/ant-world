<?php

declare(strict_types=1);

namespace AntWorld\Http;

use AntWorld\Model\Refusal;
use AntWorld\Model\Refused;
use RuntimeException;

/** A refusal the client can act on: a status, a stable code and its details. */
final class HttpError extends RuntimeException
{
    /** @param array<string, mixed> $details */
    public function __construct(
        public readonly int $status,
        public readonly string $error,
        public readonly array $details = [],
    ) {
        parent::__construct($error);
    }

    public static function of(Refused $refused): self
    {
        $status = match ($refused->reason) {
            Refusal::BadInvite => 403,
            Refusal::NoSuchSave => 404,
            Refusal::NewerSave => 409,
            Refusal::PlayingElsewhere => 423,
            Refusal::TooOften => 429,
        };
        return new self($status, $refused->reason->value, $refused->details);
    }
}
