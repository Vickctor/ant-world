import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { HUNT_BALANCE } from '@content/balance/hunt';
import { PREY_BALANCE } from '@content/balance/prey';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { FOREST } from '@content/blueprints/forest';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { PREY_MEAT } from '@domain/hunt/preyMeat';
import { STEP_FIGHT } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { ForestRegions } from '@domain/world/ForestRegions';
import { REGION_PLANT } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/** Insects in the 20 m forest, and a squad hunting one there (M7-02c2c1, ADR-0099). */
const FPS = 60;
const MINUTE = 60 * FPS;
/** The 20 m forest's region: after the plants. */
const FAR_REGION = REGION_PLANT + FOREST.plants.length;

const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();
const farPrey = (game: GameContainer) =>
  (saveOf(game).world.prey?.items ?? []).filter((item) => item.region === FAR_REGION);

/** A big colony that knows the forest a metre round the fine one. */
function bootKnowing() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const first = new GameContainer(
    { seed: 11, phase: 'established', debug: true, workers: 300, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  first.start();
  frames.frame(0);
  first.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const known = new ForestRegions(BIG_FOREST);
  for (let x = -1_750; x <= 1_750; x += 500) {
    for (let z = -1_750; z <= 1_750; z += 500) known.walk(x, z, 0);
  }
  const save = saveOf(first);
  const sight = save.world.sight;
  if (!sight) throw new Error('no sight');
  return resumeAt(
    { ...save, world: { ...save.world, sight: { ...sight, far: known.pack() } } },
    clock,
  );
}

/** Each ant's distance from insect `id` when it first bites it (mm), noted by `look`. */
function firstBites(game: GameContainer, id: number) {
  const { agents, moves } = game.work.labor;
  const gaps = new Map<number, number>();
  const at = new Float32Array(3);
  const look = () => {
    const prey = game.port.query({ type: 'Prey', id });
    if (!prey) return;
    for (let i = 0; i < agents.count; i++) {
      const ant = agents.ids[i] ?? 0;
      if (agents.step[i] !== STEP_FIGHT || gaps.has(ant)) continue;
      moves.position(i, at, 0);
      gaps.set(ant, Math.hypot((at[0] ?? 0) - prey.x, (at[2] ?? 0) - prey.z));
    }
  };
  return { gaps, look };
}

describe('insects in the 20 m forest (M7-02c2c1)', () => {
  it('come round the known regions, walk there, and a squad sent after one hunts it', () => {
    const run = bootKnowing();
    const events: DomainEvent[] = [];
    for (const type of ['HuntBegan', 'HuntEnded'] as const) {
      run.game.port.on(type, (event) => events.push(event));
    }
    let wild = farPrey(run.game);
    for (let m = 0; m < 6 * 60 && wild.length === 0; m++) {
      run.frames.frames(MINUTE);
      wild = farPrey(run.game);
    }
    const insect = wild[0];
    if (!insect) throw new Error('no insect came to the 20 m forest');
    // It came in and stays beyond the fine forest.
    for (const item of wild) expect(item.id % 16).toBe(14);
    run.game.port.send({
      type: 'FormSquad',
      ...{ x: 0, z: 0, foodId: null, preyId: insect.id, count: 20 },
    });
    const ended = () =>
      events.find((e): e is Extract<DomainEvent, { type: 'HuntEnded' }> => e.type === 'HuntEnded');
    const { gaps, look } = firstBites(run.game, insect.id);
    for (let k = 0; k < 20 * 60 * 6 && !ended(); k++) {
      run.frames.frames(FPS / 6);
      look();
    }
    expect(events.some(({ type }) => type === 'HuntBegan')).toBe(true);
    // Twenty ants take the insect that comes, whichever it is; the body lies out there, and they carry it home.
    expect(ended()).toMatchObject({ prey: insect.kind, outcome: 'killed' });
    // They step up to its side before they bite, as on the fine forest (M8-20): half a millimetre
    // of the insect's own stirring is let go.
    expect(gaps.size).toBeGreaterThan(5);
    const side = PREY_BALANCE.bodyRadiusMm[insect.kind] + HUNT_BALANCE.reachMm;
    for (const gap of gaps.values()) expect(gap).toBeLessThan(side + 0.5);
    const body = () =>
      (saveOf(run.game).world.food?.items ?? []).find(
        (item) => item.kind === PREY_MEAT[insect.kind],
      );
    const lying = body();
    expect(lying && Math.max(Math.abs(lying.x), Math.abs(lying.z))).toBeGreaterThan(1_000);
    let carried = false;
    for (let k = 0; k < 10 * 4 && !carried; k++) {
      run.frames.frames(15 * FPS);
      const now = body();
      carried = !now || now.takenMg > 0;
    }
    expect(carried).toBe(true);
  }, 900_000);
});
