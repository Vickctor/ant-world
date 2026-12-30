<?php

declare(strict_types=1);

namespace AntWorld\Model;

interface Clock
{
    /** Milliseconds since 1970. */
    public function now(): int;
}
