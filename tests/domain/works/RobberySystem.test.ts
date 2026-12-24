import { WORKS_BALANCE } from '@content/balance/works';
import type { SystemContext } from '@domain/sim/SimSystem';
import { depotFoodId } from '@domain/works/DepotStore';
import { Earthworks } from '@domain/works/Earthworks';
import { RobberySystem } from '@domain/works/RobberySystem';
import { FoodItem } from '@domain/world/FoodItem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY = 86_400_000;
const DAYS = 60;

/** Sixty garden days beside a full depot; how often it was robbed. */
function visits(options: { guarded?: boolean; everyMs?: number } = {}) {
  const { guarded = false, everyMs = DAY / 4 } = options;
  const works = new Earthworks(null, WORKS_BALANCE, { x: 0, z: 0 });
  works.place(1, 300, 0, WORKS_BALANCE.depots.pellets);
  const food = new SurfaceFood([
    new FoodItem({
      ...{ id: depotFoodId(1), kind: 'depot', scale: 1, x: 300, z: 0, yaw: 0, spoiled: false },
      ...{ appearedAt: 0, freshUntil: 1e12, goneAt: 1e12, takenMg: 0 },
      ...{ sugarMg: 1e9, proteinMg: 1e9, waterMg: 0 },
    }),
  ]);
  const squads = { guards: { covers: () => guarded } } as never;
  const state = { ...createState(5), works, food, squads };
  const sink = new RecordingSink();
  const system = new RobberySystem(5, { dayOf: (ms) => Math.floor(ms / DAY) });
  for (let t = 0; t < DAYS * DAY; t += everyMs) {
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: t });
    system.update({ state, events: sink } as unknown as SystemContext);
  }
  return sink.events;
}

describe('RobberySystem', () => {
  it('robs an unguarded depot on some days, whatever the steps', () => {
    const robbed = visits();
    const expected = DAYS * WORKS_BALANCE.robbery.chancePerDay;
    expect(robbed.length).toBeGreaterThan(expected / 2);
    expect(robbed.length).toBeLessThan(expected * 1.6);
    expect(robbed.every(({ type }) => type === 'DepotRobbed')).toBe(true);
    expect(visits({ everyMs: DAY / 48 })).toEqual(robbed);
  });

  it('leaves a guarded one alone', () => {
    expect(visits({ guarded: true })).toEqual([]);
  });
});
