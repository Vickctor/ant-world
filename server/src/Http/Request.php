<?php

declare(strict_types=1);

namespace AntWorld\Http;

/** One HTTP request as plain data; controllers never read the superglobals. */
final readonly class Request
{
    /**
     * @param array<string, string> $headers lower-case names
     * @param array<string, string> $form
     */
    public function __construct(
        public string $method,
        public string $path,
        public array $headers = [],
        public string $body = '',
        public array $form = [],
        public bool $secure = true,
        /** The body was larger than the limit, and was not read. */
        public bool $tooLarge = false,
    ) {
    }

    public static function fromGlobals(int $maxBytes): self
    {
        $headers = [];
        foreach ($_SERVER as $name => $value) {
            if (is_string($value) && str_starts_with($name, 'HTTP_')) {
                $headers[strtolower(strtr(substr($name, 5), '_', '-'))] = $value;
            }
        }
        $headers['authorization'] ??= (string) ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        $headers['content-length'] = (string) ($_SERVER['CONTENT_LENGTH'] ?? '');

        // One byte over the limit is enough to know; the rest is never held in memory.
        $body = (string) file_get_contents('php://input', length: $maxBytes + 1);
        $tooLarge = strlen($body) > $maxBytes;

        return new self(
            method: (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'),
            path: self::pathOf($_SERVER),
            headers: $headers,
            body: $tooLarge ? '' : $body,
            form: array_filter($_POST, is_string(...)),
            secure: ($_SERVER['HTTPS'] ?? 'off') !== 'off'
                || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https',
            tooLarge: $tooLarge,
        );
    }

    public function header(string $name): string
    {
        return $this->headers[$name] ?? '';
    }

    /** @return array<string, mixed> */
    public function json(): array
    {
        $data = json_decode($this->body, true, 8);
        return is_array($data) ? $data : throw new HttpError(400, 'bad-json');
    }

    /** A header holding a whole number that is not negative. */
    public function intHeader(string $name): int
    {
        $value = $this->header($name);
        if (!preg_match('/^\d{1,15}$/D', $value)) {
            throw new HttpError(400, 'bad-header', ['header' => $name]);
        }
        return (int) $value;
    }

    /**
     * The path below the folder the server is installed in.
     *
     * @param array<string, mixed> $server
     */
    private static function pathOf(array $server): string
    {
        $path = (string) parse_url((string) ($server['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
        $base = rtrim(dirname((string) ($server['SCRIPT_NAME'] ?? '')), '/');
        foreach ([$base, preg_replace('~/public$~', '', $base)] as $prefix) {
            if ($prefix !== '' && str_starts_with($path, $prefix . '/')) {
                $path = substr($path, strlen($prefix));
                break;
            }
        }
        return '/' . trim($path, '/');
    }
}
