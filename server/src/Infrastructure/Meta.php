<?php

declare(strict_types=1);

namespace AntWorld\Infrastructure;

use AntWorld\Model\MetaStore;

/** The server's own few numbers: the schema version, the day of the last cleaning. */
final readonly class Meta implements MetaStore
{
    public function __construct(private Database $db)
    {
    }

    public function get(string $name): int
    {
        $row = $this->db->row('SELECT number FROM antworld_meta WHERE name = :name', ['name' => $name]);
        return (int) ($row['number'] ?? 0);
    }

    public function set(string $name, int $number): void
    {
        $values = ['name' => $name, 'number' => $number];
        $sql = 'UPDATE antworld_meta SET number = :number WHERE name = :name';
        if ($this->db->execute($sql, $values) === 0) {
            $this->db->execute('INSERT INTO antworld_meta (name, number) VALUES (:name, :number)', $values);
        }
    }
}
