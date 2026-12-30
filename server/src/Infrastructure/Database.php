<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Config;
use AntWorld\Model\Transactions;
use Closure;
use PDO;
use PDOStatement;
use Throwable;

/** The database connection, opened by the first query. The SQL runs on MySQL and SQLite alike. */
final class Database implements Transactions
{
    private ?PDO $pdo = null;

    public function __construct(private readonly Config $config)
    {
    }

    public function run(Closure $work): mixed
    {
        $pdo = $this->pdo();
        $pdo->beginTransaction();
        try {
            $result = $work();
            $pdo->commit();
            return $result;
        } catch (Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
    }

    /**
     * How many rows the statement matched.
     *
     * @param array<string, int|string|null> $values
     */
    public function execute(string $sql, array $values = []): int
    {
        return $this->statement($sql, $values)->rowCount();
    }

    /**
     * @param array<string, int|string|null> $values
     * @return list<array<string, mixed>>
     */
    public function rows(string $sql, array $values = []): array
    {
        return $this->statement($sql, $values)->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @param array<string, int|string|null> $values
     * @return array<string, mixed>|null
     */
    public function row(string $sql, array $values = []): ?array
    {
        return $this->rows($sql, $values)[0] ?? null;
    }

    /** Opens the connection, or throws. */
    public function connect(): void
    {
        $this->pdo();
    }

    /** @param array<string, int|string|null> $values */
    private function statement(string $sql, array $values): PDOStatement
    {
        $statement = $this->pdo()->prepare($sql);
        $statement->execute($values);
        return $statement;
    }

    private function pdo(): PDO
    {
        return $this->pdo ??= new PDO(
            $this->config->dsn,
            $this->config->dbUser,
            $this->config->dbPassword,
            $this->options(),
        );
    }

    /** @return array<int, mixed> */
    private function options(): array
    {
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        if (str_starts_with($this->config->dsn, 'mysql:')) {
            // Count the matched rows, as SQLite does, not only the changed ones. PHP 8.4 moved
            // the constant.
            $name = PHP_VERSION_ID >= 80400 ? 'Pdo\Mysql::ATTR_FOUND_ROWS' : 'PDO::MYSQL_ATTR_FOUND_ROWS';
            $options[constant($name)] = true;
        }
        return $options;
    }
}
