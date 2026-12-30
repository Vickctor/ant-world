<?php

declare(strict_types=1);

namespace AntWorld\Tests;

use AntWorld\Model\Clock;

final class FakeClock implements Clock
{
    public function __construct(public int $ms)
    {
    }

    public function now(): int
    {
        return $this->ms;
    }

    public function wait(int $seconds): void
    {
        $this->ms += $seconds * 1000;
    }
}
