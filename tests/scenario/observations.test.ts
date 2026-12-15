import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import type { ObservationDefinition, ObservationId } from '@domain/progress/Observation';
import { observationMatches } from '@domain/progress/Observation';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The field journal's observations, end to end (M2-07b, ADR-0042): the whole game, headless.
 * The milestone's try-out: three tasks are open, a click on an ant that is doing one of them
 * makes it, a click on any other ant does not, and the fact shows on the ant's card.
 */
const FPS = 60;
const BOOK = OBSERVATION_BOOK as readonly ObservationDefinition[];

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 3, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  return { game, frames, clock };
}

const open = (game: GameContainer): ObservationId[] =>
  game.port.query({ type: 'Observations' })?.places.flatMap((place) => place.id ?? []) ?? [];

const made = (game: GameContainer) =>
  game.port.query({ type: 'Observations' })?.made.map((entry) => entry.id) ?? [];

/** The ants that fulfil an open task now, and those that fulfil none. */
function antsFor(game: GameContainer) {
  const tasks = open(game).map((id) => BOOK.find((entry) => entry.id === id));
  const doing: number[] = [];
  const idle: number[] = [];
  for (const ant of game.port.query({ type: 'Colony' })?.ants ?? []) {
    const activity = game.work.activities.activityOf(ant.id);
    if (!activity) continue;
    const fits = tasks.some((task) => task && observationMatches(task, activity));
    (fits ? doing : idle).push(ant.id);
  }
  return { doing, idle };
}

/** Runs until an ant does one of the open tasks; returns it, or null. */
function waitForOne(game: GameContainer, frames: ManualFrames): number | null {
  for (let s = 0; s < 600; s++) {
    const ant = antsFor(game).doing[0];
    if (ant !== undefined) return ant;
    frames.frames(FPS / 4);
  }
  return null;
}

describe('the observations', () => {
  it('opens three tasks, each one the colony can show now', () => {
    const { game } = boot();
    const tasks = open(game);
    expect(tasks).toHaveLength(3);
    expect(new Set(tasks).size).toBe(3);
    // A new colony has no corpses and no waste in the nest yet.
    expect(tasks).not.toContain('carryCorpse');
  });

  it('makes a task only on an ant that is doing it, and shows the fact on its card', () => {
    const { game, frames } = boot();
    const { idle } = antsFor(game);
    const other = idle[0];
    expect(other).toBeDefined();
    if (other === undefined) return;
    game.selection.select(other);
    frames.frames(2);
    expect(made(game)).toEqual([]);
    expect(game.antCard.getSnapshot().observed).toBeNull();

    const ant = waitForOne(game, frames);
    expect(ant).not.toBeNull();
    if (ant === null) return;
    const before = open(game);
    game.selection.select(ant);
    frames.frames(2);
    expect(made(game)).toHaveLength(1);
    const id = made(game)[0];
    expect(before).toContain(id);
    expect(open(game)).not.toContain(id);
    expect(game.antCard.getSnapshot().observed).toBe(id);
    // The place waits for tomorrow; the book shows its dot until the page is read.
    const places = game.port.query({ type: 'Observations' })?.places ?? [];
    expect(places.filter((place) => place.waits)).toHaveLength(1);
    // The journal asks at most four times a second.
    frames.frames(FPS / 2);
    expect(game.journal.observations.getSnapshot().unseen).toBe(1);
    game.journal.observations.see();
    frames.frames(FPS);
    expect(game.journal.observations.getSnapshot().unseen).toBe(0);
  }, 120_000);

  it('swaps one task a day, for one not open yet', () => {
    const { game, frames } = boot();
    const before = open(game);
    game.journal.observations.swap(0);
    frames.frames(2);
    const after = open(game);
    expect(after[0]).not.toBe(before[0]);
    expect(before).not.toContain(after[0]);
    game.journal.observations.swap(1);
    frames.frames(2);
    expect(open(game)[1]).toBe(before[1]);
    expect(game.journal.observations.getSnapshot().refusal).toBe('used');
  }, 120_000);

  it('keeps the observations in the save, and a loaded game goes on alike', () => {
    const { game, frames, clock } = boot();
    const ant = waitForOne(game, frames);
    if (ant !== null) game.selection.select(ant);
    frames.frames(FPS);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    expect(open(again.game)).toEqual(open(game));
    expect(made(again.game)).toEqual(made(game));
    for (let k = 0; k < 30; k++) {
      frames.frames(FPS);
      again.frames.frames(FPS);
    }
    expect(stateHash(again.game)).toBe(stateHash(game));
  }, 120_000);
});
