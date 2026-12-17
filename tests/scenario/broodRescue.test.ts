import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import type { WeatherKind } from '@domain/climate/Weather';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The rescue of the young and the self-closing entrance (MS-07b, ADR-0075): the whole game,
 * headless. Zone 1 is the nest's deep brood chamber, zone 2 the shallow one the rain reaches.
 */
const SLOW_MS = 300_000;
const DEEP = 1;
const SHALLOW = 2;

/** A colony whose young all lie in the shallow brood chamber; `built`: with the upgrade. */
function boot(built = false, weather: WeatherKind = 'clear') {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const first = new GameContainer(
    { seed: 5, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  first.start();
  frames.frame(0);
  first.port.send({ type: 'DebugAddBrood', stage: 'egg', count: 20 });
  first.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 10 });
  first.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 6 });
  // The weather takes orders once the climate has run (a second in).
  frames.frames(120);
  first.port.send({ type: 'DebugSetWeather', kind: weather });
  frames.frames(10);
  const run = resumeAt(shallowYoung(saveOf(first), built), clock);
  const events: DomainEvent[] = [];
  const told = ['BroodRescueBegan', 'BroodRescueEnded', 'EntranceClosingByItself'] as const;
  for (const type of told) run.game.port.on(type, (event) => events.push(event));
  return { ...run, events };
}

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

/** The save with every young one in the shallow chamber, and the upgrade done if `built`. */
function shallowYoung(save: SaveGame, built: boolean): SaveGame {
  const colony = save.world.colony;
  if (!colony?.brood) throw new Error('a colony with young');
  const brood = {
    ...colony.brood,
    cohorts: colony.brood.cohorts.map((cohort) => ({ ...cohort, zone: SHALLOW })),
    sites: { egg: SHALLOW, larva: SHALLOW, pupa: SHALLOW },
  };
  const progress = { ...colony.projects.progress, autoSeal: built ? 1 : 0 };
  const projects = { ...colony.projects, progress };
  return { ...save, world: { ...save.world, colony: { ...colony, brood, projects } } };
}

const entrance = (game: GameContainer) => game.port.query({ type: 'Entrance' });
const lyingIn = (game: GameContainer, zone: number) =>
  (game.port.query({ type: 'Brood' })?.cohorts ?? [])
    .filter((cohort) => cohort.zone === zone)
    .reduce((n, cohort) => n + cohort.count, 0);
type Run = ReturnType<typeof boot>;

function play({ frames }: Run, seconds: number): void {
  for (let k = 0; k < seconds * 10; k++) frames.frame(100);
}

describe('the rescue of the young', () => {
  it(
    'carries them all down to the deep chamber, and back when it is called off',
    () => {
      const run = boot();
      const { game } = run;
      const young = lyingIn(game, SHALLOW);
      expect(young).toBe(36);
      expect(entrance(game)?.rescueTo).toEqual({ purpose: 'brood', safe: true });
      game.port.send({ type: 'RescueBrood', on: true });
      play(run, 1);
      expect(entrance(game)?.rescue?.left).toBe(young);
      play(run, 240);
      expect(lyingIn(game, DEEP)).toBe(young);
      expect(entrance(game)?.rescue?.left).toBe(0);
      game.port.send({ type: 'RescueBrood', on: false });
      play(run, 1);
      expect(entrance(game)?.rescue).toBeNull();
      expect(run.events.map(({ type }) => type)).toEqual(['BroodRescueBegan', 'BroodRescueEnded']);
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot();
      run.game.port.send({ type: 'RescueBrood', on: true });
      play(run, 20);
      const save = saveOf(run.game);
      expect(save.directives?.rescue?.to).toBe(DEEP);
      const second = resumeAt(save, run.clock);
      run.frames.frames(600);
      second.frames.frames(600);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );

  it(
    'is begun by the self-closing entrance when rain comes, with the entrance sealed',
    () => {
      // It rains in the saved hour: the colony with the upgrade closes at once.
      const run = boot(true, 'rain');
      const { game } = run;
      expect(entrance(game)?.auto).toBe('on');
      play(run, 2);
      expect(entrance(game)?.phase).toBe('closing');
      expect(entrance(game)?.byColony).toBe(true);
      expect(entrance(game)?.rescue?.byColony).toBe(true);
      play(run, (ENTRANCE_BALANCE.waitMs + ENTRANCE_BALANCE.fillMs) / 1000 + 5);
      expect(entrance(game)?.phase).toBe('sealed');
      expect(run.events[0]).toEqual({ type: 'EntranceClosingByItself', reason: 'rain' });
    },
    SLOW_MS,
  );
});
