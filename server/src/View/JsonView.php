<?php

declare(strict_types=1);

namespace AntWorld\View;

use AntWorld\Http\HttpError;
use AntWorld\Http\Response;
use AntWorld\Model\Clock;
use AntWorld\Model\SaveVersion;
use AntWorld\Model\Vault;

/** The API's answers. Every one tells the server's time, so the devices can agree on one clock. */
final readonly class JsonView
{
    public function __construct(private Clock $clock)
    {
    }

    public function health(): Response
    {
        return $this->json(200, ['ok' => true, 'api' => 1]);
    }

    public function vault(Vault $vault, ?SaveVersion $head, string $device, int $status = 200): Response
    {
        return $this->json($status, [
            'head' => $head === null ? null : $this->fields($head),
            'playingElsewhere' => $vault->heldByOther($device, $this->clock->now()),
        ]);
    }

    /** @param list<SaveVersion> $saves */
    public function saves(array $saves): Response
    {
        return $this->json(200, ['saves' => array_map($this->fields(...), $saves)]);
    }

    public function save(SaveVersion $save, int $status): Response
    {
        return $this->json($status, ['head' => $this->fields($save)]);
    }

    public function error(HttpError $error): Response
    {
        $response = $this->json($error->status, ['error' => $error->error] + $error->details);
        $waitMs = $error->details['retryAfterMs'] ?? null;
        return $waitMs === null
            ? $response
            : $response->with(['Retry-After' => (string) (int) ceil($waitMs / 1000)]);
    }

    /** @return array<string, int|string> */
    private function fields(SaveVersion $save): array
    {
        return [
            'revision' => $save->revision,
            'savedAt' => $save->savedAt,
            'device' => $save->device,
            'bytes' => $save->bytes,
        ];
    }

    /** @param array<string, mixed> $data */
    private function json(int $status, array $data): Response
    {
        $body = json_encode($data + ['now' => $this->clock->now()], JSON_THROW_ON_ERROR);
        return new Response($status, $body, ['Content-Type' => 'application/json']);
    }
}
