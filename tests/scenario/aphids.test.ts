import { GameContainer, type GameOptions } from '@app/GameContainer';
import { FOREST } from '@content/blueprints/forest';
import { STEP_TEND, TASK_TEND } from '@domain/labor/AntAgents';
import { APHID_SEAT_FLOATS } from '@domain/world/PlantStem';
import { REGION_PLANT } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { MemoryRepository } from '../support/memorySaves';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * Tending aphids, end to end (M1-07, ADR-0025): the whole game, headless. A scout finds the
 * aphids on the dandelion's flower stalk and brings their honeydew home; nestmates climb up,
 * milk them and carry honeydew in.
 */
const FPS = 60;
const STRIDE = 10;
/** 45 minutes of play take most of the default limit on the CI's machines. */
const SLOW_MS = 120_000;

function boot(options: Partial<GameOptions> = {}, clock = new FakeClock()) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  return { game, frames, clock, saves };
}

const sugar = (game: GameContainer) => game.port.query({ type: 'Needs' })?.sugar.storeMg ?? 0;

/** A plant's region: past them lies the 20 m forest's (M7-02c2). */
const plantRegion = (region: number) =>
  region >= REGION_PLANT && region < REGION_PLANT + FOREST.plants.length;

/** How far `pos` is from the nearest aphid on the first plant (mm). */
function toAphid(game: GameContainer, pos: Float32Array): number {
  const herd = game.port.query({ type: 'Aphids' })?.colonies[0];
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < (herd?.count ?? 0); k++) {
    const seat = herd?.seats.subarray(k * APHID_SEAT_FLOATS, k * APHID_SEAT_FLOATS + 3) ?? [];
    least = Math.min(least, Math.hypot(...[0, 1, 2].map((d) => (seat[d] ?? 0) - (pos[d] ?? 0))));
  }
  return least;
}

describe('tending aphids', () => {
  it(
    'finds them, climbs to them, milks them and carries the honeydew home',
    () => {
      const { game, frames } = boot();
      const found: number[] = [];
      game.port.on('AphidsFound', (e) => found.push(e.plant));
      const { agents, moves, jobs } = game.work.labor;
      const plant = game.world.ground.blueprint.plants[0];
      if (!plant) throw new Error('the garden has a plant');
      const base = game.world.ground.plantBase(plant);
      const pos = new Float32Array(3);
      let highest = 0;
      let tending = 0;
      let farthest = 0;
      let trips = 0;
      let rises = 0;
      let before = sugar(game);
      // Only a scout comes this far from the nest (MS-04), and the colony has one.
      for (let i = 0; i < (45 * 60 * FPS) / STRIDE; i++) {
        frames.frames(STRIDE);
        for (let a = 0; a < agents.count; a++) {
          if ((moves.region[a] ?? 0) < REGION_PLANT) continue;
          moves.position(a, pos, 0);
          highest = Math.max(highest, (pos[1] ?? 0) - base);
          if (agents.task[a] !== TASK_TEND || agents.step[a] !== STEP_TEND) continue;
          tending++;
          farthest = Math.max(farthest, toAphid(game, pos));
        }
        for (const job of jobs.jobs) expect(job.taken).toBeLessThanOrEqual(job.slots);
        const now = game.port.query({ type: 'Labor' })?.trips.tendAphids.count ?? 0;
        const stored = sugar(game);
        // A trip home from the aphids puts its honeydew in the stores.
        if (now > trips && stored > before + 1e-9) rises++;
        trips = now;
        before = stored;
      }
      expect(found).toEqual([0]);
      // Up the stalk to the aphids, 46 mm and more above the ground.
      expect(highest).toBeGreaterThan(46);
      // Always beside one of them, near enough for its feelers (M8-19).
      expect(farthest).toBeLessThan(2.7);
      expect(tending).toBeGreaterThan(0);
      expect(trips).toBeGreaterThanOrEqual(3);
      expect(rises).toBeGreaterThanOrEqual(2);
      const aphids = game.port.query({ type: 'Aphids' })?.colonies[0];
      expect(aphids?.known).toBe(true);
      expect(game.port.query({ type: 'Labor' })?.jobs.map((job) => job.kind)).toContain(
        'tendAphids',
      );
    },
    SLOW_MS,
  );

  it('goes on after a load exactly as if it had never stopped, ants up the stalk too', async () => {
    const clock = new FakeClock();
    const first = boot({ seed: 7 }, clock);
    const { moves } = first.game.work.labor;
    const onPlant = () => {
      for (let a = 0; a < moves.count; a++) if (plantRegion(moves.region[a] ?? 0)) return true;
      return false;
    };
    first.frames.frames(12 * 60 * FPS);
    // A scout may climb up first with the news (M7-02c2): wait for the herd to be known.
    const known = () => first.game.port.query({ type: 'Aphids' })?.colonies.some((c) => c.known);
    for (let s = 0; s < 10 * 60 && !(onPlant() && known()); s++) first.frames.frames(FPS);
    expect(onPlant()).toBe(true);
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1);
    if (!save) throw new Error('a save expected');
    expect(save.game.world.labor?.ants.some((ant) => plantRegion(ant.region))).toBe(true);
    expect(save.game.world.aphids?.some((herd) => herd.known)).toBe(true);
    // Loaded at the same wall time and driven frame by frame alongside: the same state, step
    // for step, as the loop's time not stepped yet is saved too (M2-02b).
    const second = resumeAt(save.game, clock);
    expect(stateHash(second.game)).toBe(stateHash(first.game));
    for (let i = 0; i < 60 * FPS; i++) {
      first.frames.frame();
      second.frames.frame();
      if (i % 10 === 0) expect(stateHash(second.game)).toBe(stateHash(first.game));
    }
    expect(stateHash(second.game)).toBe(stateHash(first.game));
  });
});
