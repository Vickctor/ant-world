<?php

declare(strict_types=1);

namespace AntWorld\Model;

use Closure;

interface Transactions
{
    /**
     * Everything in the closure is stored, or nothing.
     *
     * @template T
     * @param Closure(): T $work
     * @return T
     */
    public function run(Closure $work): mixed;
}
