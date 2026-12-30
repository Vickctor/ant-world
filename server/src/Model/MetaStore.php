<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** A few named numbers of the server itself. */
interface MetaStore
{
    /** 0 where it was never set. */
    public function get(string $name): int;

    public function set(string $name, int $number): void;
}
