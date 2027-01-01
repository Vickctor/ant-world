import { StoreRoom } from '@domain/colony/StoreRoom';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, MS_PER_HOUR, mg } from '@domain/core/units';
import { storeCommandHandlers } from '@domain/nest/storeCommandHandlers';
import { StoreClearing } from '@domain/rules/StoreClearing';
import type { SimState } from '@domain/sim/SimState';
import { NestZones } from '@domain/world/NestZones';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext } from '../../support/ruleFixtures';

const BALANCE = { mgPerWorkerBioHour: 2, mostWorkers: 40 };
const zone = (id: number, x: number): Zone => ({
  ...{ id, purpose: 'store', x, y: 0, radiusX: 4, radiusY: 2 },
});

/** Two store chambers, `share` full, and the command that changes what they keep. */
function setup(share: number) {
  const zones = new NestZones([zone(0, 5), zone(1, 20)], []);
  const scale = { voxelMm: 1, depthVoxels: 1 };
  const balance = { mgPerMm3: { sugar: 1, protein: 1 }, closedFrom: 0.95 };
  const room = new StoreRoom(zones.list, scale, balance, { x: 0, y: 0 });
  const colony = testColony();
  for (const food of ['sugar', 'protein'] as const) {
    colony.stores.withdraw(food, mg(colony.stores.amount(food)));
    colony.stores.deposit(food, mg(room.capacity(food) * share));
  }
  const state = { colony, zones } as unknown as SimState;
  const handler = storeCommandHandlers(room).SetStoreKeeps;
  const send = (id: number, keeps: 'mixed' | 'sugar' | 'protein') => {
    const command = { type: 'SetStoreKeeps', zone: id, keeps } as const;
    const refused = handler.validate(state, command);
    if (refused === null) handler.apply(state, command, { emit: () => {} });
    return refused;
  };
  const rule = new StoreClearing(zones, room, BALANCE);
  const run = (bioHours: number, steps = 1) =>
    applyInSteps(rule, ruleContext(colony), bioMs(bioHours * MS_PER_HOUR), steps);
  return { zones, room, colony, send, run };
}

describe('StoreClearing (M8-25b)', () => {
  it('carries what does not belong to the others, and loses nothing', () => {
    const { zones, room, colony, send, run } = setup(0.3);
    expect(send(0, 'sugar')).toBeNull();
    const before = colony.stores.amount('protein');
    const own = () => room.lyingIn(colony.stores, zones.list[0] as Zone, 'protein');
    const there = own();
    expect(there).toBeGreaterThan(0);
    run(0.1);
    expect(own()).toBeLessThan(there);
    expect(own()).toBeGreaterThan(0);
    run(100);
    expect(own()).toBe(0);
    expect(zones.list[0]).toEqual({ ...zone(0, 5), keeps: 'sugar' });
    expect(colony.stores.amount('protein')).toBe(before);
  });

  it('waits while the others have no room for it, and goes on when something was eaten', () => {
    const { zones, colony, send, run } = setup(1);
    expect(send(0, 'protein')).toBeNull();
    const leaving = () => zones.list[0]?.leaving?.sugar ?? 0;
    const all = leaving();
    run(100);
    expect(leaving()).toBe(all);
    colony.stores.withdraw('sugar', mg(5));
    run(100);
    expect(leaving()).toBeCloseTo(all - 5, 9);
  });

  it('carries as much in one long step as in many short ones', () => {
    const left = (steps: number) => {
      const { zones, send, run } = setup(0.4);
      send(0, 'sugar');
      run(0.15, steps);
      return zones.list[0]?.leaving?.protein ?? 0;
    };
    expect(left(1)).toBeGreaterThan(0);
    expect(left(300)).toBeCloseTo(left(1), 6);
  });

  it('refuses to give up the last chamber of a food, what is set already, and junk', () => {
    const { send } = setup(0.5);
    expect(send(0, 'mixed')).toBe('no-change');
    expect(send(7, 'sugar')).toBe('not-found');
    expect(send(0, 'honey' as never)).toBe('invalid-value');
    expect(send(0, 'sugar')).toBeNull();
    expect(send(1, 'sugar')).toBe('last-room');
    expect(send(1, 'protein')).toBeNull();
    expect(send(0, 'protein')).toBe('last-room');
  });

  it('is saved and hashed only where the player changed something', () => {
    const { zones, send } = setup(0.5);
    const hash = (nest: NestZones) => {
      const hasher = new StateHasher();
      nest.hashInto(hasher);
      return hasher.digest();
    };
    const plain = hash(zones);
    expect(zones.savePlans()).toEqual([]);
    send(1, 'protein');
    expect(hash(zones)).not.toBe(plain);
    const again = new NestZones([zone(0, 5), zone(1, 20)], [], zones.savePlans());
    expect(again.list).toEqual(zones.list);
    expect(hash(again)).toBe(hash(zones));
    send(1, 'mixed');
    expect(zones.list[1]?.keeps).toBeUndefined();
  });
});
