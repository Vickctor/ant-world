<?php

declare(strict_types=1);

namespace AntWorld\Controller;

use AntWorld\Http\Request;
use AntWorld\Http\Response;
use AntWorld\View\JsonView;

final readonly class HealthController
{
    public function __construct(private JsonView $view)
    {
    }

    public function show(Request $request): Response
    {
        return $this->view->health();
    }
}
