import type { DomainEvent } from '@domain/core/DomainEvent';
import { AwayDiscovery } from '@domain/labor/away/AwayDiscovery';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { FoodItem } from '@domain/world/FoodItem';
import type { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';

const BALANCE = { nearMs: 150_000, farMm: 150, farPower: 6, gatherBoost: 3, nearMm: 100 };
const PLANNER = { slotsFor: () => 2, tendSlotsFor: () => 2 } as unknown as DemandPlanner;
const MINUTE = 60_000;

function piece(id: number, x: number, z: number): FoodItem {
  return new FoodItem({
    id,
    kind: 'biscuit',
    scale: 1,
    x,
    z,
    yaw: 0,
    appearedAt: 0,
    freshUntil: 1e9,
    goneAt: 1e9,
    spoiled: false,
    sugarMg: 2,
    proteinMg: 0.2,
    waterMg: 0,
    takenMg: 0,
  });
}

/** A gather mark round (200, 0), 30 mm wide. */
const GATHER_FAR = {
  covers: (kind: string, x: number, z: number) => kind === 'gather' && Math.hypot(x - 200, z) <= 30,
} as unknown as MarkRegistry;

/** A garden of pieces at these distances from the entrance (at 0, 0), ids from 1. */
function world(distances: readonly number[], marks: MarkRegistry | null = null) {
  const told: DomainEvent[] = [];
  const food = new SurfaceFood(distances.map((d, k) => piece(k + 1, d, 0)));
  const jobs = new JobBoard();
  return {
    told,
    world: {
      food,
      aphids: null,
      marks,
      jobs,
      events: { emit: (e: DomainEvent) => told.push(e) },
    },
  };
}

/** Searches with `scouts` in one-minute steps for `minutes`; when each piece was found. */
function foundAfter(
  distances: readonly number[],
  scouts: number,
  minutes: number,
  searchers = 0,
  balance: ConstructorParameters<typeof AwayDiscovery>[0] = BALANCE,
  marks: MarkRegistry | null = null,
): number[] {
  const discovery = new AwayDiscovery(balance, PLANNER, { plants: [], entrance: { x: 0, z: 0 } });
  const garden = world(distances, marks);
  const when = distances.map(() => Number.POSITIVE_INFINITY);
  for (let m = 1; m <= minutes; m++) {
    discovery.search(garden.world, { scouts, searchers }, MINUTE);
    for (let k = 0; k < discovery.foundCount; k++) {
      const id = discovery.foundId(k);
      when[id - 1] = Math.min(when[id - 1] ?? Number.POSITIVE_INFINITY, m);
    }
    discovery.announce(garden.world);
  }
  return when;
}

const median = (values: readonly number[]) =>
  [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

describe('AwayDiscovery (M2-05)', () => {
  it('finds the near pieces within minutes, the far ones much later, as the walking scouts do', () => {
    const near = Array.from({ length: 41 }, () => 60);
    const far = Array.from({ length: 41 }, () => 200);
    // With four scouts: √4 = 2, so 75 s on average for a near piece.
    const nearFound = foundAfter(near, 4, 600);
    const farFound = foundAfter(far, 4, 600);
    expect(median(nearFound)).toBeLessThanOrEqual(2);
    expect(median(farFound)).toBeGreaterThan(5 * median(nearFound));
  });

  it('finds sooner with more scouts, but less than in proportion', () => {
    const pieces = Array.from({ length: 41 }, () => 120);
    const few = median(foundAfter(pieces, 1, 600));
    const many = median(foundAfter(pieces, 16, 600));
    expect(many).toBeLessThan(few);
    expect(many).toBeGreaterThanOrEqual(few / 6);
  });

  it('finds things near the nest with the idle gatherers, the far ones only with scouts (MS-04)', () => {
    const pieces = [60, 95, 105, 200];
    const [a, b, c, d] = foundAfter(pieces, 0, 600, 4);
    expect(Math.max(a ?? 0, b ?? 0)).toBeLessThan(60);
    expect([c, d]).toEqual([Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY]);
    // With scouts too, the gatherers only quicken the near ones.
    expect(foundAfter(pieces, 4, 600, 5).slice(2)).toEqual(foundAfter(pieces, 4, 600).slice(2));
  });

  it('finds things in a gather mark with the idle gatherers too, however far it is', () => {
    const pieces = [200, 300];
    const [marked, beyond] = foundAfter(pieces, 0, 600, 4, BALANCE, GATHER_FAR);
    expect(marked).toBeLessThan(60);
    expect(beyond).toBe(Number.POSITIVE_INFINITY);
  });

  it('finds the same piece as soon every time: its luck comes from its id', () => {
    expect(foundAfter([90, 140, 180], 3, 300)).toEqual(foundAfter([90, 140, 180], 3, 300));
  });

  it('tells the find once the finder is home, and only if some of the piece is left', () => {
    const discovery = new AwayDiscovery(BALANCE, PLANNER, { plants: [], entrance: { x: 0, z: 0 } });
    const garden = world([50, 50]);
    discovery.search(garden.world, { scouts: 4, searchers: 0 }, 60 * MINUTE);
    expect(discovery.foundCount).toBe(2);
    expect(garden.told).toEqual([]);
    // The first finder took its piece whole.
    garden.world.food.byId(1)?.take(10, { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 });
    discovery.announce(garden.world);
    expect(garden.told).toEqual([{ type: 'FoodFound', id: 2, kind: 'biscuit' }]);
    expect(garden.world.jobs.find('haul', 2)).toBeTruthy();
    expect(garden.world.jobs.find('haul', 1)).toBeFalsy();
  });

  it('knows how much of the step a piece was known for', () => {
    const discovery = new AwayDiscovery(BALANCE, PLANNER, { plants: [], entrance: { x: 0, z: 0 } });
    const garden = world([60]);
    discovery.search(garden.world, { scouts: 4, searchers: 0 }, 60 * MINUTE);
    const left = discovery.shareLeft(1);
    expect(left).toBeGreaterThan(0.5);
    expect(left).toBeLessThan(1);
    expect(discovery.shareLeft(99)).toBe(1);
  });

  it('finds food out in the 20 m forest by its own, gentler curve (M7-02c2b)', () => {
    const pieces = Array.from({ length: 41 }, () => 3_000);
    // Without the far numbers a piece 3 m out is out of reach…
    expect(median(foundAfter(pieces, 10, 600))).toBe(Number.POSITIVE_INFINITY);
    // …with them ten scouts come upon it in about ten minutes.
    const far = { nearMs: 600_000, farMm: 2_000, farPower: 2, innerHalfMm: 1_000 };
    const found = median(foundAfter(pieces, 10, 600, 0, { ...BALANCE, far }));
    expect(found).toBeGreaterThan(2);
    expect(found).toBeLessThan(30);
  });
});
