import { WORKS_BALANCE } from '@content/balance/works';
import { JobBoard } from '@domain/labor/JobBoard';
import { DepotStore, depotFoodId } from '@domain/works/DepotStore';
import { Earthworks } from '@domain/works/Earthworks';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';

describe('DepotStore', () => {
  it('takes no load where the food has spoiled', () => {
    const works = new Earthworks(null, WORKS_BALANCE, { x: 0, z: 0 });
    works.place(1, 400, 0, WORKS_BALANCE.depots.pellets);
    const food = new SurfaceFood();
    const jobs = new JobBoard();
    const store = new DepotStore({ works, food, jobs, clock: { worldMs: 0 }, slotsFor: () => 2 });
    const depot = store.at(402, 0);
    if (!depot) throw new Error('a standing depot expected');
    store.bring(depot, { sugarMg: 1, proteinMg: 0, waterMg: 0, materialMg: 0 });
    expect(store.at(402, 0)).toBe(depot);
    expect(jobs.find('haul', depotFoodId(1))).not.toBeNull();
    food.byId(depotFoodId(1))?.spoil();
    expect(store.at(402, 0)).toBeNull();
  });
});
