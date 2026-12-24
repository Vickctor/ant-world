import { GameContainer } from '@app/GameContainer';
import type { SimulationPort } from '@application/SimulationPort';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { FakeClock, ManualFrames } from './fakePlatform';
import { MidsummerCalendar } from './summerWeek';

const MINUTES_PER_DAY = 24 * 60;
/** The live frames of a visit in which the player's orders take hold (20 ms each). */
const VISIT_FRAMES = 500;

/** One absence: the workers and ants before and after it, and the stores at its end (%). */
export interface Absence {
  readonly before: number;
  readonly after: number;
  readonly sugar: number;
  readonly protein: number;
}

export interface LongPlay {
  readonly seed: number;
  readonly days: number;
  /** How long the player stays away at a time (1 day). */
  readonly absenceDays?: number;
  /** The colony's workers at the start; the usual new colony without. */
  readonly ants?: number;
  readonly difficulty?: DifficultyId;
  /** What the player does on each short visit; `step` lets an order take hold. */
  readonly visit?: (port: SimulationPort, step: () => void) => void;
}

/** Weeks of a summer's play in short visits, the time between caught up as absences (MJ). */
export function month(play: LongPlay): readonly Absence[] {
  const { seed, days, absenceDays = 1, ants, difficulty = 'normal', visit } = play;
  const clock = new FakeClock();
  clock.wall = Date.UTC(2027, 5, 21, 5, 0);
  const frames = new ManualFrames(clock);
  const options = { seed, phase: 'established', debug: true, difficulty } as const;
  const game = new GameContainer(ants === undefined ? options : { ...options, workers: ants }, {
    ...{ wallClock: clock, frames, calendar: new MidsummerCalendar() },
  });
  game.start();
  frames.frame(0);
  const out: Absence[] = [];
  for (let day = 0; day < days; day += absenceDays) {
    visit?.(game.port, () => frames.frame());
    frames.frames(VISIT_FRAMES);
    const before = antsOf(game.port);
    game.debug?.away.controller.jump(absenceDays * MINUTES_PER_DAY);
    while (game.catchUp.gaps.busy) frames.frame();
    const needs = game.port.query({ type: 'Needs' });
    const { sugar, protein } = { sugar: needs?.sugar.level, protein: needs?.protein.level };
    out.push({ before, after: antsOf(game.port), sugar: sugar ?? 0, protein: protein ?? 0 });
  }
  game.dispose();
  return out;
}

function antsOf(port: SimulationPort): number {
  return port.query({ type: 'Brood' })?.ants ?? 0;
}
