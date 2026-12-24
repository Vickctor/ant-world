import { WORKS_BALANCE } from '@content/balance/works';
import { JobBoard } from '@domain/labor/JobBoard';
import { DepotStore, depotFoodId } from '@domain/works/DepotStore';
import { AllSites, Earthworks } from '@domain/works/Earthworks';
import { parseWorks } from '@domain/works/parseSavedWorks';
import type { FoodLoad } from '@domain/world/FoodItem';
import { FoodItem } from '@domain/world/FoodItem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { RecordingSink } from '../../support/testSimulation';

const HOUR = 3_600_000;
const HOME = { x: 0, z: 0 };
const { rampart, depots } = WORKS_BALANCE;

const works = () => new Earthworks(null, WORKS_BALANCE, HOME);

function piece(id: number, x: number, more: Partial<FoodItem> = {}): FoodItem {
  return new FoodItem({
    ...{ id, kind: 'earthworm', scale: 1, x, z: 0, yaw: 0, spoiled: false },
    ...{ appearedAt: 0, freshUntil: HOUR, goneAt: 2 * HOUR, takenMg: 0 },
    ...{ sugarMg: 0, proteinMg: 5, waterMg: 0, ...more },
  });
}

const load = (sugarMg: number, proteinMg: number): FoodLoad => ({
  ...{ sugarMg, proteinMg, waterMg: 0, materialMg: 0 },
});

describe('Earthworks', () => {
  it('builds the rampart first, then the depots, and tells when each is whole', () => {
    const w = works();
    expect([w.next(), w.stirred, w.keepsOut]).toEqual([null, false, 0]);
    w.place(1, 300, 0);
    w.buildRampart();
    const sink = new RecordingSink();
    const wall = w.next();
    expect(wall).toBe(w.rampart);
    wall?.add(rampart.pellets / 2, sink);
    expect(w.keepsOut).toBeCloseTo(rampart.keepsOut / 2);
    wall?.add(rampart.pellets, sink);
    expect(w.keepsOut).toBeCloseTo(rampart.keepsOut);
    const depot = w.next();
    expect(w.byKey(depot?.key ?? -1)).toBe(depot);
    depot?.add(depots.pellets, sink);
    expect(w.next()).toBeNull();
    expect(sink.events).toEqual([{ type: 'RampartBuilt' }, { type: 'DepotBuilt', slot: 1 }]);
  });

  it('puts the pellets all round the wall', () => {
    const w = works();
    w.buildRampart();
    const at = { x: 0, z: 0 };
    const quarters = new Set<string>();
    for (let k = 0; k < 8; k++) {
      w.rampart?.spot(k, at);
      expect(Math.hypot(at.x, at.z)).toBeCloseTo(rampart.ringMm);
      quarters.add(`${at.x > 0}${at.z > 0}`);
    }
    expect(quarters.size).toBe(4);
  });

  it('sends the haulers to a standing depot only near the food and well before home', () => {
    const w = works();
    w.place(1, 400, 0);
    expect(w.depotFor({ x: 450, z: 0 })).toBeNull();
    w.depot(1)?.ring.add(depots.pellets, new RecordingSink());
    expect(w.depotFor({ x: 450, z: 0 })?.slot).toBe(1);
    expect(w.depotFor({ x: 400 + depots.reachMm + 1, z: 0 })).toBeNull();
    expect(w.depotFor({ x: 150, z: 0 })).toBeNull();
  });

  it('comes back from a save as it was', () => {
    const w = works();
    w.buildRampart(12);
    w.place(2, 300, 40, 7);
    w.robbedDay = 5;
    const saved = parseWorks(JSON.parse(JSON.stringify(w.data())));
    expect(new Earthworks(saved, WORKS_BALANCE, HOME).data()).toEqual(w.data());
    expect(w.freeSlot()).toBe(1);
    expect(() => parseWorks({ rampart: -1, depots: [], robbedDay: null })).toThrow();
  });

  it('gives the builders each kind of site in turn', () => {
    const [a, b] = [works(), works()];
    const all = new AllSites([a, b]);
    expect(all.next()).toBeNull();
    b.buildRampart();
    expect(all.next()).toBe(b.rampart);
    expect(all.byKey(b.rampart?.key ?? -1)).toBe(b.rampart);
  });
});

describe('DepotStore', () => {
  function store() {
    const w = works();
    w.place(1, 400, 0, depots.pellets);
    const food = new SurfaceFood();
    const jobs = new JobBoard([], 1);
    const clock = { worldMs: 0 };
    const parts = { works: w, food, jobs, clock, slotsFor: () => 3 };
    return { w, food, jobs, clock, store: new DepotStore(parts) };
  }

  it('keeps what is brought as a piece of food with its own job, lasting as its parts do', () => {
    const { w, food, jobs, clock, store: s } = store();
    const depot = w.depot(1);
    if (!depot) throw new Error('it stands');
    s.bring(depot, load(1, 1));
    const stock = food.byId(depotFoodId(1));
    expect(stock).toMatchObject({ kind: 'depot', x: 400, sugarMg: 1, proteinMg: 1 });
    expect(stock?.freshUntil).toBe(depots.freshHours * HOUR);
    expect(jobs.find('haul', 1)?.slots).toBe(3);
    clock.worldMs = 10 * HOUR;
    s.bring(depot, load(0, 2));
    expect(stock?.freshUntil).toBeCloseTo((depots.freshHours + 5) * HOUR);
    expect(jobs.jobs).toHaveLength(1);
  });

  it('takes no water, nothing rare, nothing of its own, and no more than it holds', () => {
    const { w, store: s } = store();
    const depot = w.depot(1);
    if (!depot) throw new Error('it stands');
    expect(s.taking(piece(100, 420))).toBe(depot);
    expect(s.taking(piece(101, 420, { proteinMg: 0, waterMg: 3 }))).toBeNull();
    expect(s.taking(piece(102, 420, { kind: 'resin' }))).toBeNull();
    expect(s.taking(piece(103, 420, { kind: 'depot' }))).toBeNull();
    s.bring(depot, load(depots.capacityMg, 0));
    expect(s.taking(piece(100, 420))).toBeNull();
    expect(s.at(402, 3)).toBe(depot);
    expect(s.at(300, 0)).toBeNull();
  });
});
