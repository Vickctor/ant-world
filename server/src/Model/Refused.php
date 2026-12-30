<?php

declare(strict_types=1);

namespace AntWorld\Model;

use RuntimeException;

final class Refused extends RuntimeException
{
    /** @param array<string, int> $details */
    public function __construct(
        public readonly Refusal $reason,
        public readonly array $details = [],
    ) {
        parent::__construct($reason->value);
    }
}
