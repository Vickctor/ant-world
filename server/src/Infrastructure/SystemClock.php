<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\Clock;

final class SystemClock implements Clock
{
    public function now(): int
    {
        return (int) (microtime(true) * 1000);
    }
}
