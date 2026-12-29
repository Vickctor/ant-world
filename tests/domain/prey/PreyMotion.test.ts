import { PREY_BALANCE } from '@content/balance/prey';
import { Pathfinder } from '@domain/nav/Pathfinder';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { PreyGround } from '@domain/prey/PreyGround';
import { PreyHerd } from '@domain/prey/PreyHerd';
import { PreyMotion } from '@domain/prey/PreyMotion';
import { NEAR_PREY_PLACE } from '@domain/prey/PreyVisits';
import { REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const HALF = 250;
const STONE = { x: 60, z: 0, radius: 30 };
const HOUR = 3_600_000;
const STEP = 100;

/** A flat garden with a stone in it, one insect of `kind` in its middle, and an ant or none. */
function setup(
  kind: PreyKind,
  ant: { x: number; z: number } | null = null,
  id = 32,
  halfMm = HALF,
) {
  const side = (2 * halfMm) / 5;
  const terrain = new SurfaceTerrain(side, 5, new Float32Array((side + 1) ** 2));
  const surface = new SurfaceNav(terrain, 5, [STONE], 1);
  const paths = new Pathfinder([surface], [], 4);
  const herd = new PreyHerd({ graphs: [surface], paths }, 4);
  const near = {
    nearest(x: number, z: number, radius: number, out: Float32Array) {
      if (!ant || Math.hypot(ant.x - x, ant.z - z) > radius) return false;
      out[0] = ant.x;
      out[1] = ant.z;
      return true;
    },
  };
  const entrance = { x: -150, z: -150 };
  const shape = { ...PREY_BALANCE.ground, entrance, halfMm, holeHalfMm: 0 };
  const ground = new PreyGround(REGION_SURFACE, surface, shape);
  const places = { ground, far: null, entrance, plants: [] };
  const motion = new PreyMotion(7, herd, places, PREY_BALANCE, near);
  const prey = herd.add({
    ...{ id, kind, arrivesAt: 0, leavesAt: 3 * HOUR, plant: -1 },
    entryCell: surface.cellAt(0, 0),
    exitCell: surface.cellAt(240, 200),
  });
  const at = new Float32Array(3);
  const place = () => {
    herd.moves.position(prey.slot, at, 0);
    return { x: at[0] ?? 0, z: at[2] ?? 0 };
  };
  let simMs = 0;
  /** Steps for `ms`, calling `each` after every step; `world`: the garden time then. */
  const run = (ms: number, each = () => {}, world = HOUR) => {
    for (const end = simMs + ms; simMs < end; ) {
      simMs += STEP;
      motion.step(prey, simMs, STEP, world);
      each();
    }
  };
  return { surface, herd, motion, prey, place, run, now: () => simMs };
}

describe('PreyMotion', () => {
  it.each(['beetle', 'nymph', 'larva', 'caterpillar'] as const)(
    'a %s walks about with rests, at its pace, never through a stone or off the edge',
    (kind) => {
      const { place, run, prey } = setup(kind);
      const pace = (PREY_BALANCE.kinds[kind].speedMmPerS * STEP) / 1_000;
      let last = place();
      let walked = 0;
      let rested = 0;
      run(20 * 60_000, () => {
        const here = place();
        const step = Math.hypot(here.x - last.x, here.z - last.z);
        expect(step).toBeLessThanOrEqual(pace + 1e-3);
        expect(Math.hypot(here.x - STONE.x, here.z - STONE.z)).toBeGreaterThan(STONE.radius - 3);
        expect(Math.max(Math.abs(here.x), Math.abs(here.z))).toBeLessThan(HALF - 20);
        walked += step;
        if (!prey.walking) rested += STEP;
        last = here;
      });
      expect(walked).toBeGreaterThan(pace * 1_000);
      expect(rested).toBeGreaterThan(60_000);
    },
  );

  it('a beetle runs from an ant beside it, and calms down when it is far', () => {
    const { place, run, prey, now } = setup('beetle', { x: 6, z: 0 });
    run(600);
    expect(prey.startledUntil).toBeGreaterThan(now());
    run(2_000);
    // Faster than it walks, away from the ant.
    expect(place().x).toBeLessThan(-25);
    run(20_000);
    expect(prey.startledUntil).toBeLessThan(now());
  });

  it('a caterpillar rolls up and lies still while an ant is near', () => {
    const { place, run, prey, now } = setup('caterpillar', { x: 3, z: 0 });
    run(600);
    const here = place();
    run(60_000, () => expect(prey.walking).toBe(false));
    expect(place()).toEqual(here);
    expect(prey.startledUntil).toBeGreaterThan(now());
  });

  it('a ladybird larva takes no notice of an ant', () => {
    const { run, prey } = setup('larva', { x: 3, z: 0 });
    run(30_000);
    expect(prey.startledUntil).toBe(0);
  });

  it('makes for its way out when its time is nearly up, and is gone there', () => {
    const { run, motion, prey } = setup('nymph');
    const late = prey.leavesAt - PREY_BALANCE.leaveAheadMs / 2;
    let goneAt = -1;
    let ms = 0;
    run(
      10 * 60_000,
      () => {
        ms += STEP;
        if (goneAt < 0 && motion.gone(prey, late)) goneAt = ms;
      },
      late,
    );
    expect(goneAt).toBeGreaterThan(60_000);
    expect(motion.gone(prey, prey.leavesAt)).toBe(true);
  });

  it('a saved insect goes on exactly as the one that was never saved', () => {
    const { run, herd, surface, prey } = setup('beetle');
    run(33_300);
    const saved = structuredClone(herd.save());
    const paths = new Pathfinder([surface], [], 4);
    const again = new PreyHerd({ graphs: [surface], paths }, 4, saved);
    expect(again.save()).toEqual(saved);
    expect(again.byId(prey.id)?.turns).toBe(prey.turns);
  });

  it('one round the nest turns back when it strays from there (M8-13)', () => {
    const { reachMm } = PREY_BALANCE.near;
    const share = (id: number) => {
      const { place, run } = setup('nymph', null, id, 2 * reachMm);
      let near = 0;
      let steps = 0;
      run(2 * HOUR, () => {
        const { x, z } = place();
        const [, longest] = PREY_BALANCE.kinds.nymph.reachMm;
        if (Math.max(Math.abs(x), Math.abs(z)) <= reachMm + longest) near++;
        steps++;
      });
      return near / steps;
    };
    expect(share(NEAR_PREY_PLACE)).toBe(1);
    expect(share(0)).toBeLessThan(1);
  });

  it('one round the nest stays where it was while nobody watches, then is at its way out (M8-13)', () => {
    const { motion, prey, place, run, surface, herd } = setup('beetle', null, NEAR_PREY_PLACE);
    run(30_000);
    const { x, z } = place();
    for (let k = 1; k <= 5; k++) motion.reseat(prey, HOUR + k * 300_000);
    const after = place();
    expect(Math.hypot(after.x - x, after.z - z)).toBeLessThan(surface.cellMm);
    run(30_000);
    expect(place()).not.toEqual(after);
    motion.reseat(prey, 3 * HOUR - 60_000);
    expect(herd.moves.cell[prey.slot]).toBe(prey.exitCell);
  });
});
