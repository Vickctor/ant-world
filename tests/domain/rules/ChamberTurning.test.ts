import { Brood } from '@domain/colony/Brood';
import { BroodChambers } from '@domain/colony/BroodChambers';
import { NestRoom } from '@domain/colony/NestRoom';
import { StoreRoom } from '@domain/colony/StoreRoom';
import { bioMs, mg } from '@domain/core/units';
import { AwayNursing } from '@domain/labor/away/AwayNursing';
import { ChamberTurns, hollowId } from '@domain/nest/ChamberTurns';
import { turnCommandHandlers } from '@domain/nest/turnCommandHandlers';
import { ChamberTurning, youngIn } from '@domain/rules/ChamberTurning';
import { StoreClearing } from '@domain/rules/StoreClearing';
import type { SimState } from '@domain/sim/SimState';
import { VoxelGrid } from '@domain/soil/VoxelGrid';
import { NestZones } from '@domain/world/NestZones';
import type { ChamberPurpose, Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { ruleContext } from '../../support/ruleFixtures';

const SCALE = { voxelMm: 1, depthVoxels: 1 };
const HOLLOW = { x: 90, y: 5, radiusX: 4, radiusY: 2 };
const zone = (id: number, purpose: Zone['purpose'], x: number): Zone => ({
  ...{ id, purpose, x, y: 0, radiusX: 4, radiusY: 2 },
});

function setup(list: readonly Zone[], maxZones = 16) {
  const zones = new NestZones(list, []);
  const balance = { mgPerMm3: { sugar: 1, protein: 1 }, closedFrom: 0.95 };
  const room = new StoreRoom(zones.list, SCALE, balance, { x: 0, y: 0 });
  const colony = testColony();
  for (const food of ['sugar', 'protein'] as const) {
    colony.stores.withdraw(food, mg(colony.stores.amount(food)));
    if (Number.isFinite(room.capacity(food))) {
      colony.stores.deposit(food, mg(room.capacity(food) * 0.3));
    }
  }
  const state = { colony, zones, temporary: null } as unknown as SimState;
  const { TurnChamber } = turnCommandHandlers(new ChamberTurns(room, [HOLLOW], maxZones));
  const send = (id: number, purpose: ChamberPurpose) => {
    const command = { type: 'TurnChamber', zone: id, purpose } as const;
    const refused = TurnChamber.validate(state, command);
    if (refused === null) TurnChamber.apply(state, command, { emit: () => {} });
    return refused;
  };
  const clearing = new StoreClearing(zones, room, { mgPerWorkerBioHour: 2, mostWorkers: 40 });
  const turning = new ChamberTurning(zones);
  const run = (bioHours: number) => {
    const context = ruleContext(colony);
    clearing.apply(context, bioMs(bioHours * 3_600_000));
    turning.apply(context);
  };
  return { zones, room, colony, state, send, run };
}

describe('giving a chamber another purpose (M8-23)', () => {
  it('empties a store chamber first, and loses no food', () => {
    const { zones, room, colony, send, run } = setup([
      zone(0, 'store', 5),
      zone(1, 'store', 20),
      zone(2, 'brood', 40),
    ]);
    const before = [colony.stores.amount('sugar'), colony.stores.amount('protein')];
    expect(send(0, 'rest')).toBeNull();
    expect(zones.turning).toBe(1);
    run(0.01);
    expect(zones.list[0]).toMatchObject({ purpose: 'store', turning: 'rest' });
    // Nothing more is carried into it.
    expect(room.filling(colony.stores)).toBe(1);
    run(100);
    expect(zones.list[0]).toEqual(zone(0, 'rest', 5));
    expect(zones.turning).toBe(0);
    expect([colony.stores.amount('sugar'), colony.stores.amount('protein')]).toEqual(before);
    for (const food of ['sugar', 'protein'] as const) {
      expect(room.capacity(food)).toBeGreaterThanOrEqual(colony.stores.amount(food));
    }
  });

  it('has the nurses carry every young one out of a brood chamber', () => {
    const { zones, colony, send, run } = setup([
      zone(0, 'store', 5),
      zone(1, 'brood', 20),
      zone(2, 'brood', 40),
    ]);
    const balance = { mm3PerYoung: 1, crowdedFrom: 0.7, takesUntil: 0.95 };
    const chambers = new BroodChambers(zones.list, SCALE, balance);
    const { brood } = colony;
    for (let k = brood.size - 1; k >= 0; k--) brood.take(k, brood.countAt(k));
    for (let stage = 0; stage < 3; stage++) brood.setSite(stage, 2);
    brood.add(0, 12, 0, 1);
    expect(youngIn(brood, 1)).toBe(12);
    expect(send(1, 'rest')).toBeNull();
    expect(chambers.keeps(1)).toBe(false);
    run(1);
    expect(zones.list[1]?.turning).toBe('rest');
    const nursing = new AwayNursing(
      {
        ...{ roundMs: 60_000, carryTripMs: 10_000, carryShare: 1, queenNurses: 0 },
        carry: { egg: 4, larva: 1, pupa: 1 },
      },
      chambers,
    );
    nursing.nurse(colony, 4, 4, 120_000);
    expect([youngIn(brood, 1), youngIn(brood, 2)]).toEqual([0, 12]);
    run(1);
    expect(zones.list[1]?.purpose).toBe('rest');
    expect(zones.list[1]?.turning).toBeUndefined();
  });

  it('can be called off, and the chamber is what it was', () => {
    const list = [zone(0, 'store', 5), zone(1, 'store', 20)];
    const { zones, room, colony, send, run } = setup(list);
    const capacity = room.capacity('sugar');
    send(0, 'wintering');
    run(0.05);
    expect(send(0, 'store')).toBeNull();
    run(0.05);
    expect(zones.list).toEqual(list);
    expect(zones.turning).toBe(0);
    expect(room.capacity('sugar')).toBeCloseTo(capacity);
    expect(room.lyingIn(colony.stores, zones.list[0] as Zone, 'sugar')).toBeGreaterThan(0);
  });

  it('keeps the last store and brood chamber, and those that always stay', () => {
    const { send, state, colony } = setup([
      zone(0, 'store', 5),
      zone(1, 'brood', 20),
      zone(2, 'treasury', 40),
      zone(3, 'founding', 60),
    ]);
    // The founding chamber keeps both as well.
    expect(send(0, 'rest')).toBeNull();
    expect(send(2, 'rest')).toBe('not-found');
    expect(send(3, 'rest')).toBe('not-found');
    expect(send(1, 'treasury')).toBe('locked');
    expect(send(1, 'brood')).toBe('no-change');
    expect(send(1, 'attic' as never)).toBe('invalid-value');
    Object.assign(state, { temporary: { rescue: { to: 1 } } });
    expect(send(1, 'rest')).toBe('rescuing');
    expect(colony.winterChoice).toBeNull();
    const alone = setup([zone(0, 'store', 5), zone(1, 'brood', 20)]);
    expect(alone.send(0, 'rest')).toBe('last-room');
    expect(alone.send(1, 'rest')).toBe('last-room');
  });

  it('gives a starting chamber without a purpose one, unless the nest has too many', () => {
    const list = [zone(0, 'store', 5), zone(1, 'brood', 20)];
    const { zones, send } = setup(list);
    expect(send(hollowId(0), 'rest')).toBeNull();
    expect(zones.list[2]).toEqual({ id: 2, purpose: 'rest', ...HOLLOW });
    expect(send(hollowId(0), 'store')).toBe('not-found');
    expect(send(hollowId(1), 'store')).toBe('not-found');
    expect(setup(list, 2).send(hollowId(0), 'rest')).toBe('too-many');
  });

  it('is saved half done and done', () => {
    const list = [zone(0, 'store', 5), zone(1, 'store', 20), zone(2, 'brood', 40)];
    const { zones, send, run } = setup(list);
    const again = () => new NestZones(list, zones.save(), zones.savePlans());
    send(0, 'rest');
    expect(again().list).toEqual(zones.list);
    expect(again().turning).toBe(1);
    run(100);
    expect(again().list).toEqual(zones.list);
    expect(again().list[0]?.purpose).toBe('rest');
  });

  it('gives room for many more ants only once it is a rest chamber', () => {
    const { zones, send, run } = setup([zone(0, 'store', 5), zone(1, 'store', 20)]);
    const balance = { cavityMm3PerAnt: 4, restMm3PerAnt: 1, crowdingPower: 2, maxAnts: 1_000 };
    const grid = new VoxelGrid(
      { sx: 10, sy: 10, sz: 4, voxelMm: 1 },
      new Uint8Array(400),
      1 as never,
    );
    const room = new NestRoom(grid, balance, () => 1, { zones, scale: SCALE });
    const before = room.room;
    expect(before).toBe(new NestRoom(grid, balance).room);
    send(0, 'rest');
    expect(room.room).toBe(before);
    run(100);
    expect(room.room).toBeGreaterThan(before + 20);
  });
});

describe('the young of a chamber', () => {
  it('are counted by where they lie', () => {
    expect(youngIn(new Brood(), 0)).toBe(0);
  });
});
