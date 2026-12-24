import { APHID_BALANCE } from '@content/balance/aphids';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { StoreRoom } from '@domain/colony/StoreRoom';
import { Waste } from '@domain/colony/Waste';
import { mg } from '@domain/core/units';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { foodNatures } from '@domain/labor/WorldOps';
import { AphidColonies } from '@domain/world/AphidColony';
import { FoodItem, type FoodItemData, type FoodLoad } from '@domain/world/FoodItem';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const NATURES = foodNatures(FOOD_BALANCE.kinds);
const planner = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE);

function piece(id: number, kind: FoodItemData['kind'], changes: Partial<FoodItemData> = {}) {
  const k = FOOD_BALANCE.kinds[kind];
  return new FoodItem({
    id,
    kind,
    scale: 1,
    x: 0,
    z: 0,
    yaw: 0,
    appearedAt: 0,
    freshUntil: 1e9,
    goneAt: 2e9,
    spoiled: false,
    sugarMg: k.sugarMg,
    proteinMg: k.proteinMg,
    waterMg: k.waterMg,
    takenMg: 0,
    ...changes,
  });
}

describe('DemandPlanner', () => {
  it('carries solid food in bites and liquid food in the crop', () => {
    expect(planner.carryOf('biscuit')).toBe('bite');
    expect(planner.carryOf('apple')).toBe('crop');
    expect(planner.freshLoadMg('biscuit')).toBe(LABOR_BALANCE.carry.biteMg);
    expect(planner.freshLoadMg('honeydew')).toBe(LABOR_BALANCE.carry.cropMg);
    // A biscuit crumb is three bites; its food goes with its mass.
    const biscuit = FOOD_BALANCE.kinds.biscuit;
    expect(planner.tripMg('biscuit') * 3).toBeCloseTo(biscuit.sugarMg + biscuit.proteinMg, 9);
  });

  it('gives a job as many places as fit around the food and as it has trips left', () => {
    // A biscuit crumb: three trips, though five ants would fit around it.
    const crumb = piece(1, 'biscuit');
    expect(planner.slotsFor(crumb)).toBe(3);
    const load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
    crumb.take(planner.tripMg('biscuit') * 2, load);
    expect(planner.slotsFor(crumb)).toBe(1);
    // An apple slice: hundreds of trips, but only so many ants fit around it.
    expect(planner.slotsFor(piece(2, 'apple'))).toBe(LABOR_BALANCE.maxSlots);
    // A small, nearly drunk drop still has one place.
    expect(planner.slotsFor(piece(3, 'honeydew', { scale: 0.75, sugarMg: 0.001 }))).toBe(1);
  });

  it('takes jobs off for food that spoiled, was eaten up or went, and resizes the rest', () => {
    const food = new SurfaceFood();
    const crumb = piece(10, 'biscuit');
    const apple = piece(20, 'apple');
    const drop = piece(30, 'honeydew');
    for (const item of [crumb, apple, drop]) food.add(item);
    const jobs = new JobBoard();
    const onCrumb = jobs.post('haul', 10, 3);
    jobs.post('haul', 20, 12);
    jobs.post('haul', 30, 2);
    jobs.post('haul', 40, 1);
    apple.spoil();
    const load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
    crumb.take(planner.tripMg('biscuit'), load);
    planner.update(jobs, food, null);
    expect(jobs.jobs.map((job) => job.target)).toEqual([10, 30]);
    expect(onCrumb.slots).toBe(2);
    drop.take(1, load);
    planner.update(jobs, food, null);
    expect(jobs.jobs.map((job) => job.target)).toEqual([10]);
  });

  it('gives the aphids as many tenders as their number wants, and drops unknown ones', () => {
    const aphids = new AphidColonies([
      { plant: 0, count: 40, honeydewMg: 0, known: true, worldMs: null, eggs: 0, stored: 0 },
      { plant: 1, count: 1_000, honeydewMg: 0, known: true, worldMs: null, eggs: 0, stored: 0 },
      { plant: 2, count: 12, honeydewMg: 0, known: false, worldMs: null, eggs: 0, stored: 0 },
    ]);
    const jobs = new JobBoard();
    const forty = jobs.post('tendAphids', 0, 1);
    const crowd = jobs.post('tendAphids', 1, 1);
    jobs.post('tendAphids', 2, 1);
    jobs.post('tendAphids', 9, 1);
    planner.update(jobs, new SurfaceFood(), aphids);
    // 40 aphids want six tenders; a huge colony no more than the plant's limit.
    expect(forty.slots).toBe(Math.round(40 * APHID_BALANCE.antsPerAphid));
    expect(crowd.slots).toBe(LABOR_BALANCE.tend.maxSlots);
    // Aphids nobody knows of, or none at all, have no job.
    expect(jobs.jobs.map((job) => job.target)).toEqual([0, 1]);
    planner.update(jobs, new SurfaceFood(), null);
    expect(jobs.jobs).toEqual([]);
  });

  it('takes off the jobs inside an avoid mark (M1-08)', () => {
    const plants = [
      { x: 100, z: 0 },
      { x: -100, z: 0 },
    ];
    const marked = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE, plants);
    const food = new SurfaceFood();
    food.add(piece(10, 'biscuit', { x: 50, z: 50 }));
    food.add(piece(20, 'biscuit', { x: -50, z: 50 }));
    const aphids = new AphidColonies([
      { plant: 0, count: 20, honeydewMg: 0, known: true, worldMs: null, eggs: 0, stored: 0 },
      { plant: 1, count: 20, honeydewMg: 0, known: true, worldMs: null, eggs: 0, stored: 0 },
    ]);
    const jobs = new JobBoard();
    jobs.post('haul', 10, 1);
    jobs.post('haul', 20, 1);
    jobs.post('tendAphids', 0, 1);
    jobs.post('tendAphids', 1, 1);
    const marks = new MarkRegistry(null);
    marks.add('avoid', 50, 50, 20);
    marks.add('avoid', -100, 0, 20);
    // A gather mark takes nothing off.
    marks.add('gather', -50, 50, 20);
    marked.update(jobs, food, aphids, marks);
    expect(jobs.jobs.map((job) => [job.kind, job.target])).toEqual([
      ['haul', 20],
      ['tendAphids', 0],
    ]);
  });

  it('posts the cleaning job once enough waste lies in the nest, one place per load (M1-10)', () => {
    const MIDDEN = { x: 92, z: 70 };
    const cleaner = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE, [], MIDDEN);
    const { postAboveMg, loadMg, maxSlots } = LABOR_BALANCE.clean;
    const jobs = new JobBoard();
    const food = new SurfaceFood();
    const waste = new Waste({ nestMg: postAboveMg * 0.5, middenMg: 0 });
    cleaner.update(jobs, food, null, null, waste.nestMg);
    expect(jobs.jobs).toEqual([]);
    waste.add(postAboveMg);
    cleaner.update(jobs, food, null, null, waste.nestMg);
    const job = jobs.find('cleanNest', 0);
    expect(job?.slots).toBe(Math.ceil((postAboveMg * 1.5) / loadMg));
    // More waste, more places, up to the limit.
    waste.add(loadMg * 20);
    cleaner.update(jobs, food, null, null, waste.nestMg);
    expect(job?.slots).toBe(maxSlots);
    // Picked up: the job stays while some is left, and goes once the nest is clean.
    waste.take(waste.nestMg - loadMg * 0.1);
    cleaner.update(jobs, food, null, null, waste.nestMg);
    expect(jobs.find('cleanNest', 0)?.slots).toBe(1);
    waste.take(1);
    cleaner.update(jobs, food, null, null, waste.nestMg);
    expect(jobs.find('cleanNest', 0)).toBeNull();
  });

  it('cleans nothing without a midden, or with the midden marked to be avoided', () => {
    const waste = new Waste({ nestMg: 3, middenMg: 0 });
    const jobs = new JobBoard();
    planner.update(jobs, new SurfaceFood(), null, null, waste.nestMg);
    expect(jobs.jobs).toEqual([]);
    const cleaner = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE, [], { x: 92, z: 70 });
    const marks = new MarkRegistry(null);
    cleaner.update(jobs, new SurfaceFood(), null, marks, waste.nestMg);
    expect(jobs.jobs.map((job) => job.kind)).toEqual(['cleanNest']);
    marks.add('avoid', 90, 70, 20);
    cleaner.update(jobs, new SurfaceFood(), null, marks, waste.nestMg);
    expect(jobs.jobs).toEqual([]);
  });

  it('leaves the inedible part of a bite as waste, none of what is drunk', () => {
    // An insect is a fifth food: a bite of 0.2 mg protein brings 0.8 mg of shell.
    expect(planner.wasteOf('insect', 0.2)).toBeCloseTo(0.8, 9);
    // A biscuit crumb is nearly all food.
    const biscuit = FOOD_BALANCE.kinds.biscuit;
    const food = biscuit.sugarMg + biscuit.proteinMg;
    expect(planner.wasteOf('biscuit', food)).toBeCloseTo(biscuit.freshMg - food, 9);
    expect(planner.wasteOf('honeydew', 1)).toBe(0);
    expect(planner.wasteOf('apple', 1)).toBe(0);
    expect(planner.wasteOf('insect', 0)).toBe(0);
  });

  it('calls more haulers to big food once the stronger recruitment is made (M2-08)', () => {
    const own = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE);
    const colony = testColony();
    const apple = piece(4, 'apple', { scale: 3 });
    own.lookAt(colony);
    const before = own.slotsFor(apple);
    expect(before).toBe(LABOR_BALANCE.maxSlots);
    colony.projects.start('strongRecruit');
    colony.projects.advance(1);
    own.lookAt(colony);
    expect(own.slotsFor(apple)).toBe(
      Math.round(LABOR_BALANCE.maxSlots * UPGRADE_BALANCE.upgrades.strongRecruit.haulBoost[0]),
    );
    // A crumb still calls only as many as it has trips.
    expect(own.slotsFor(piece(5, 'biscuit'))).toBe(3);
  });

  it('brings more a trip with a full crop and with cutting (M5-04)', () => {
    const own = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE);
    const colony = testColony();
    own.lookAt(colony);
    const crop = own.cropMg();
    const bite = own.biteMg();
    const honeydew = own.tripMg('honeydew');
    const { fullCrop, cutting } = UPGRADE_BALANCE.upgrades;
    colony.projects.start('fullCrop');
    colony.projects.advance(1);
    colony.projects.start('cutting');
    colony.projects.advance(1);
    own.lookAt(colony);
    expect(own.cropMg()).toBeCloseTo(crop * (1 + fullCrop.cropGain[0]), 12);
    expect(own.tripMg('honeydew')).toBeCloseTo(honeydew * (1 + fullCrop.cropGain[0]), 12);
    expect(own.biteMg()).toBeCloseTo(bite * (1 + cutting.biteGain[0]), 12);
  });

  it('lets food wait while the store chambers are full of it, and keeps its job (M3-02c)', () => {
    const zones: Zone[] = [{ id: 0, purpose: 'store', x: 0, y: 0, radiusX: 2, radiusY: 2 }];
    const room = new StoreRoom(
      zones,
      { voxelMm: 1, depthVoxels: 1 },
      { mgPerMm3: { sugar: 1, protein: 1 }, closedFrom: 0.95 },
      { x: 0, y: 0 },
    );
    const own = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE, undefined, null, room);
    const colony = testColony();
    const food = new SurfaceFood();
    const apple = piece(1, 'apple');
    const fly = piece(2, 'insect');
    food.add(apple);
    food.add(fly);
    const jobs = new JobBoard();
    jobs.post('haul', 1, 2);
    jobs.post('haul', 2, 2);
    const missing = room.capacity('sugar') - colony.stores.amount('sugar');
    colony.stores.deposit('sugar', mg(missing));
    own.lookAt(colony);
    own.update(jobs, food, null);
    expect(jobs.find('haul', 1)?.slots).toBe(0);
    expect(jobs.find('haul', 2)?.slots).toBeGreaterThan(0);
    expect(own.freshRoomMg(apple)).toBeCloseTo(0);
    expect(own.freshRoomMg(fly)).toBeGreaterThan(0);
    // A save keeps the waiting job, and a new chamber calls the ants again.
    expect(
      () =>
        new JobBoard(
          jobs.jobs.map((job) => job.data()),
          9,
        ),
    ).not.toThrow();
    zones.push({ id: 1, purpose: 'store', x: 9, y: 0, radiusX: 2, radiusY: 2 });
    own.update(jobs, food, null);
    expect(jobs.find('haul', 1)?.slots).toBeGreaterThan(0);
  });

  it('keeps the tending open for the aphid eggs while the sugar is full (M10-01)', () => {
    const zones: Zone[] = [{ id: 0, purpose: 'store', x: 0, y: 0, radiusX: 2, radiusY: 2 }];
    const room = new StoreRoom(
      zones,
      { voxelMm: 1, depthVoxels: 1 },
      { mgPerMm3: { sugar: 1, protein: 1 }, closedFrom: 0.95 },
      { x: 0, y: 0 },
    );
    const own = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE, undefined, null, room);
    const colony = testColony();
    colony.stores.deposit('sugar', mg(room.capacity('sugar') - colony.stores.amount('sugar')));
    const aphids = new AphidColonies([
      { plant: 0, count: 40, honeydewMg: 0, known: true, worldMs: null, eggs: 0, stored: 8 },
    ]);
    const jobs = new JobBoard();
    const tending = jobs.post('tendAphids', 0, 1);
    own.lookAt(colony, null, 'summer');
    own.update(jobs, new SurfaceFood(), aphids);
    expect(tending.slots).toBeGreaterThan(0);
    own.lookAt(colony, null, 'autumn');
    own.update(jobs, new SurfaceFood(), aphids);
    expect(tending.slots).toBe(0);
  });
});
