<?php

declare(strict_types=1);

namespace AntWorld\Service;

use AntWorld\Model\SaveVersion;

/** Which saves are kept: the newest ones, the last of each recent day, and the pinned ones. */
final readonly class Retention
{
    private const DAY_MS = 86_400_000;

    public function __construct(
        private int $recent = 3,
        private int $days = 7,
        private int $pins = 5,
    ) {
    }

    /**
     * @param list<SaveVersion> $saves newest first
     * @return list<SaveVersion> the ones to delete
     */
    public function expired(array $saves, int $now): array
    {
        $expired = [];
        $daysKept = [];
        $pinsKept = 0;
        foreach ($saves as $index => $save) {
            $day = intdiv($save->storedAt, self::DAY_MS);
            $lastOfDay = !isset($daysKept[$day]) && intdiv($now, self::DAY_MS) - $day < $this->days;
            $daysKept[$day] = true;
            $pinned = $save->pinnedUntil > $now && $pinsKept < $this->pins;
            $pinsKept += $pinned ? 1 : 0;
            if ($index >= $this->recent && !$lastOfDay && !$pinned) {
                $expired[] = $save;
            }
        }
        return $expired;
    }
}
