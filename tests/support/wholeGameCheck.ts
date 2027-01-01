import { expect } from 'vitest';
import type { WeekMode } from './summerWeekCheck';
import { type GameDay, wholeGame, YEAR_DAYS } from './wholeGame';

/**
 * Whole games to the nuptial flight (M11-05, ADR-0189), three gardens a mode: minutes each, so
 * they only run by `pnpm balance game`, a file a mode, side by side.
 */
export const GAMES = process.env.HV_BALANCE === 'game';
export const GARDENS = [11, 23, 37];

/** The real day the colony's second year begins on. */
const FIRST_SPRING = 30;

/**
 * The flight at the latest (real days), and the fewest ants at the end of any day after the first
 * week. The realistic mode may lose the queen for good, and the player does not nurse her: there
 * only the colony's living on is asked for.
 */
const TARGETS = {
  kid: { flightBy: 15, leastAnts: 40, sure: true },
  normal: { flightBy: 60, leastAnts: 20, sure: true },
  realistic: { flightBy: 60, leastAnts: 10, sure: false },
} as const;

export function checkWholeGame(mode: WeekMode, seed: number): void {
  const target = TARGETS[mode];
  // The first garden lives through a whole year: a kid's thousand ants take a quarter of an hour.
  const most = seed === GARDENS[0] ? Math.max(target.flightBy, YEAR_DAYS) : target.flightBy;
  const { days, flight, flightDay, lostOn, playedMin } = wholeGame(mode, seed, most);
  const end = flightDay
    ? `flew on day ${flightDay}, ${flight?.stars} stars, ${flight?.queensAway} of ${flight?.queens} queens, ${playedMin / 60} h played`
    : `no flight in ${days.length} days`;
  process.stdout.write(`${mode}\t${seed}\t${end}\n${days.map(line).join('\n')}\n`);
  expect(lostOn).toBeNull();
  if (target.sure) expect(flightDay ?? most + 1).toBeLessThanOrEqual(target.flightBy);
  // Where a winter is asked for, no colony flies in its first summer.
  if (flightDay !== null && mode !== 'kid') expect(flightDay).toBeGreaterThan(FIRST_SPRING);
  for (const { ants } of days.slice(7)) expect(ants).toBeGreaterThanOrEqual(target.leastAnts);
}

function line(day: GameDay): string {
  const { ants, brood, sugar, protein, level, hatched, lost, care, crew, flight } = day;
  const colony = `${ants}+${brood}\tsugar ${sugar} protein ${protein}\tlevel ${level}`;
  return `  ${day.day}\t(${day.yearDay})\t${colony}\t+${hatched} -${lost || 0}\tcare ${care}\t${flight}\t${crew}`;
}
