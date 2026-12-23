import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';
import { withLevel, withSoldiers } from '../support/soldierSaves';

/** The soldiers, end to end (M8-01b, ADR-0110): the whole game, headless. */
const SLOW_MS = 240_000;
const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const colonyOf = (game: GameContainer) => {
  const { colony } = saveOf(game).world;
  if (!colony) throw new Error('a colony expected');
  return colony;
};

/** `ticks` frames of a whole tick each: a game loaded in between falls into the same step. */
function pass(frames: ManualFrames, ticks: number): void {
  for (let k = 0; k < ticks; k++) frames.frame(20);
}

/** A colony of sixty workers, its save changed by `edit`, going on from there. */
function boot(edit: (save: SaveGame) => SaveGame) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const first = new GameContainer(
    { seed: 3, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  first.start();
  frames.frame(0);
  first.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  pass(frames, 50);
  const run = resumeAt(edit(saveOf(first)), clock);
  first.dispose();
  const order = (...commands: Command[]) => {
    for (const command of commands) run.game.port.send(command);
    pass(run.frames, 100);
  };
  const page = () => {
    run.game.journal.queen.refresh();
    return run.game.journal.queen.getSnapshot().page?.soldiers;
  };
  return { ...run, order, page };
}

const guard = (count: number): Command => ({ type: 'AssignWorkers', kind: 'guard', count });
const squad = (count: number): Command => ({
  ...{ type: 'FormSquad', x: 30, z: 30, foodId: null, preyId: null, count },
});

describe('the soldiers', () => {
  it('cannot be asked for before the colony has learnt to raise them', () => {
    const { game, frames, page } = boot((save) => save);
    game.journal.queen.setSoldiers('many');
    frames.frames(120);
    expect(page()).toMatchObject({ open: false, direction: 'workers' });
    game.dispose();
  });

  it(
    'grow from the larvae while the player is away, and the queen’s page tells of them',
    () => {
      const { game, frames, order, page } = boot((save) => withLevel(save, 3));
      order({ type: 'DebugAddBrood', stage: 'larva', count: 20 });
      game.journal.queen.setSoldiers('many');
      frames.frames(120);
      expect(page()).toMatchObject({ open: true, direction: 'many', grown: 0 });
      let raising = 0;
      for (let hour = 0; hour < 120 && page()?.grown === 0; hour += 4) {
        game.debug?.away.controller.jump(4 * 60);
        frames.frame();
        const soldiers = page();
        if (soldiers?.raising) expect(soldiers.firstDays).toBeGreaterThanOrEqual(1);
        raising = Math.max(raising, soldiers?.raising ?? 0);
      }
      expect(raising).toBeGreaterThan(0);
      const grown = colonyOf(game).ants.filter((ant) => ant.soldier);
      expect(grown.length).toBe(page()?.grown);
      expect(grown.length).toBeGreaterThan(0);
      game.dispose();
    },
    SLOW_MS,
  );

  it('go first into a squad, though they are the youngest', () => {
    let ids: number[] = [];
    const { game, order } = boot((save) => {
      const made = withSoldiers(save, 3);
      ids = made.ids;
      return made.save;
    });
    order(squad(5));
    const [formed] = game.port.query({ type: 'Squads' })?.squads ?? [];
    expect(formed?.soldiers).toBe(3);
    expect(formed?.members).toHaveLength(5);
    expect(formed?.members).toEqual(expect.arrayContaining(ids));
    game.dispose();
  });

  it('go first on guard, and make a small post strong enough for the spider', () => {
    const { game, frames, order } = boot((save) => withSoldiers(save, 4).save);
    order(guard(4));
    for (let k = 0; k < 1200; k++) frames.frame(100);
    const info = game.port.query({ type: 'Squads' });
    expect(info?.posts[0]).toMatchObject({ guards: 4, soldiers: 4 });
    game.guards.presenter.refresh();
    expect(game.guards.presenter.getSnapshot().posts[0]?.state).toBe('strong');
    game.dispose();
  });

  it('take a worker guard’s place, and go on the same from a save', () => {
    const { game, frames, clock, order } = boot((save) => withSoldiers(save, 2).save);
    order(guard(6));
    const again = resumeAt(saveOf(game), clock);
    pass(frames, 600);
    pass(again.frames, 600);
    expect(stateHash(again.game)).toBe(stateHash(game));
    game.dispose();
    again.game.dispose();
  });
});
