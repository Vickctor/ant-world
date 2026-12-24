import { UNREACHABLE } from '@domain/nav/NavGraph';
import { NavSpace } from '@domain/nav/NavSpace';
import { Pathfinder, type SubRegions } from '@domain/nav/Pathfinder';
import { AIR } from '@domain/soil/SoilMaterial';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { carvedGrid } from '../../support/soilFixtures';

function world() {
  const terrain = new SurfaceTerrain(10, 5, new Float32Array(121));
  const surface = new SurfaceNav(terrain, 5, [], 0);
  // An L-shaped tunnel: floor along x at y 1, then a shaft up at x 8.
  const grid = carvedGrid(
    10,
    8,
    3,
    (x, y, z) => z === 1 && ((y === 1 && x >= 1 && x <= 8) || (x === 8 && y >= 1)),
  );
  const nest = new NavSpace(grid);
  const entrance = surface.cellAt(0, 0);
  const shaftTop = grid.index(8, 7, 1);
  const pathfinder = new Pathfinder(
    [surface, nest],
    [{ a: { region: REGION_SURFACE, cell: entrance }, b: { region: REGION_NEST, cell: shaftTop } }],
    2,
  );
  return { grid, nest, surface, pathfinder, entrance, shaftTop };
}

describe('Pathfinder', () => {
  it('leads downhill to the goal, one step at a time', () => {
    const { grid, pathfinder, shaftTop } = world();
    const field = pathfinder.field(REGION_NEST, shaftTop);
    let cell = grid.index(1, 1, 1);
    let steps = 0;
    while (cell !== shaftTop && steps < 30) {
      const next = pathfinder.nextStep(REGION_NEST, cell, field, steps);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(field.get(next)).toBeLessThan(field.get(cell));
      cell = next;
      steps++;
    }
    expect(cell).toBe(shaftTop);
    expect(pathfinder.nextStep(REGION_NEST, shaftTop, field, 0)).toBe(-1);
  });

  it('reuses cached fields and evicts the least recently used', () => {
    const { grid, pathfinder, shaftTop } = world();
    const a = pathfinder.field(REGION_NEST, shaftTop);
    pathfinder.field(REGION_NEST, shaftTop);
    expect(pathfinder.builds).toBe(1);
    pathfinder.field(REGION_NEST, grid.index(1, 1, 1));
    pathfinder.field(REGION_NEST, shaftTop);
    expect(pathfinder.builds).toBe(2);
    pathfinder.field(REGION_NEST, grid.index(4, 1, 1));
    expect(pathfinder.builds).toBe(3);
    // The field for (1,1,1) was the oldest and went; the shaft's stayed.
    expect(pathfinder.field(REGION_NEST, shaftTop)).toBe(a);
    expect(pathfinder.builds).toBe(3);
  });

  it('rebuilds stale fields after digging, at most two per tick', () => {
    const { grid, nest, pathfinder, shaftTop } = world();
    const first = grid.index(1, 1, 1);
    pathfinder.field(REGION_NEST, shaftTop);
    pathfinder.field(REGION_NEST, first);
    grid.set(grid.index(1, 2, 1), AIR);
    grid.set(grid.index(1, 3, 1), AIR);
    nest.sync();
    pathfinder.beginTick();
    const before = pathfinder.builds;
    pathfinder.field(REGION_NEST, shaftTop);
    pathfinder.field(REGION_NEST, first);
    expect(pathfinder.builds).toBe(before + 2);
    expect(pathfinder.field(REGION_NEST, first).get(grid.index(1, 3, 1))).toBeLessThan(UNREACHABLE);
  });

  it('knows which portal leads where, from both sides', () => {
    const { pathfinder, entrance, shaftTop } = world();
    expect(pathfinder.portalBetween(REGION_SURFACE, REGION_NEST)?.here.cell).toBe(entrance);
    expect(pathfinder.portalBetween(REGION_NEST, REGION_SURFACE)?.here.cell).toBe(shaftTop);
    expect(pathfinder.portalBetween(REGION_NEST, REGION_NEST)).toBeNull();
  });

  it('routes through the garden between regions no portal joins', () => {
    const { surface, nest, entrance, shaftTop } = world();
    // A third region (a plant, M1-07) joined to the garden only.
    const plant = new SurfaceNav(new SurfaceTerrain(4, 5, new Float32Array(25)), 5, [], 0);
    const foot = surface.cellAt(20, 20);
    const pathfinder = new Pathfinder(
      [surface, nest, plant],
      [
        {
          a: { region: REGION_SURFACE, cell: entrance },
          b: { region: REGION_NEST, cell: shaftTop },
        },
        { a: { region: REGION_SURFACE, cell: foot }, b: { region: REGION_PLANT, cell: 0 } },
      ],
      2,
    );
    // From the nest to the plant: first out of the nest.
    const out = pathfinder.portalBetween(REGION_NEST, REGION_PLANT);
    expect(out?.here.cell).toBe(shaftTop);
    expect(out?.there.region).toBe(REGION_SURFACE);
    // From the plant to the nest: first down to the garden.
    const down = pathfinder.portalBetween(REGION_PLANT, REGION_NEST);
    expect(down?.here.cell).toBe(0);
    expect(down?.there).toEqual({ region: REGION_SURFACE, cell: foot });
    // From the garden, straight on.
    expect(pathfinder.portalBetween(REGION_SURFACE, REGION_PLANT)?.here.cell).toBe(foot);
  });

  it('of several portals to the next region takes the one nearest the goal (M7-02c2)', () => {
    const { surface, nest, entrance, shaftTop } = world();
    // A far region joined to the garden at two of its corners.
    const far = new SurfaceNav(new SurfaceTerrain(4, 5, new Float32Array(25)), 5, [], 0);
    const west = surface.nearestWalkable(-18, 0, 2);
    const east = surface.nearestWalkable(18, 0, 2);
    const pathfinder = new Pathfinder(
      [surface, nest, far],
      [
        {
          a: { region: REGION_SURFACE, cell: entrance },
          b: { region: REGION_NEST, cell: shaftTop },
        },
        { a: { region: REGION_SURFACE, cell: west }, b: { region: REGION_PLANT, cell: 0 } },
        { a: { region: REGION_SURFACE, cell: east }, b: { region: REGION_PLANT, cell: 3 } },
      ],
      2,
    );
    expect(pathfinder.portalToward(REGION_SURFACE, REGION_PLANT, 40, 0)?.here.cell).toBe(east);
    expect(pathfinder.portalToward(REGION_SURFACE, REGION_PLANT, -40, 0)?.here.cell).toBe(west);
    // From the nest the way is out of it first, whatever the goal.
    expect(pathfinder.portalToward(REGION_NEST, REGION_PLANT, 40, 0)?.here.cell).toBe(shaftTop);
    // Back from the far region to the garden: the nearer of its two cells.
    expect(pathfinder.portalToward(REGION_PLANT, REGION_SURFACE, 9, 0)?.there.cell).toBe(east);
  });

  it('leaves and enters a lent region by its own ways, through its parent (M7-02c2c2)', () => {
    const { surface, nest, entrance, shaftTop } = world();
    const far = new SurfaceNav(new SurfaceTerrain(4, 5, new Float32Array(25)), 5, [], 0);
    const lent = new SurfaceNav(new SurfaceTerrain(4, 5, new Float32Array(25)), 5, [], 0);
    const gate = surface.nearestWalkable(18, 0, 2);
    const asked: string[] = [];
    const subs: SubRegions = {
      parent: REGION_PLANT,
      first: REGION_PLANT + 1,
      count: 1,
      exit: (sub, cell) => {
        asked.push(`exit ${sub} ${cell}`);
        return { here: { region: sub, cell }, there: { region: REGION_PLANT, cell: 7 } };
      },
      entry: (sub, ant) => {
        asked.push(`entry ${sub} ${ant.goal}`);
        return { here: { region: REGION_PLANT, cell: 2 }, there: { region: sub, cell: ant.goal } };
      },
    };
    const pathfinder = new Pathfinder(
      [surface, nest, far, lent],
      [
        {
          a: { region: REGION_SURFACE, cell: entrance },
          b: { region: REGION_NEST, cell: shaftTop },
        },
        { a: { region: REGION_SURFACE, cell: gate }, b: { region: REGION_PLANT, cell: 0 } },
      ],
      2,
      subs,
    );
    const ant = { cell: 4, goal: 9, x: 0, z: 0 };
    const lentRegion = REGION_PLANT + 1;
    // From the garden: to the parent first, by the garden's own portal.
    expect(pathfinder.portalToward(REGION_SURFACE, lentRegion, 0, 0, ant)?.here.cell).toBe(gate);
    // From the parent: in by the lent region's way; from it, out by its way, wherever to.
    expect(pathfinder.portalToward(REGION_PLANT, lentRegion, 0, 0, ant)?.there.cell).toBe(9);
    expect(pathfinder.portalToward(lentRegion, REGION_NEST, 0, 0, ant)?.there.cell).toBe(7);
    expect(asked).toEqual([`entry ${lentRegion} 9`, `exit ${lentRegion} 4`]);
  });

  it('takes the way out of the nest its whole way is shorter by (M8-04)', () => {
    const grid = carvedGrid(30, 8, 3, (x, y, z) => {
      if (z !== 1) return false;
      return (y === 1 && x >= 1 && x <= 28) || ((x === 2 || x === 27) && y >= 1);
    });
    const terrain = new SurfaceTerrain(10, 5, new Float32Array(121));
    const surface = new SurfaceNav(terrain, 5, [], 0);
    const [west, east] = [surface.cellAt(-20, 0), surface.cellAt(15, 0)];
    const [first, second] = [grid.index(2, 7, 1), grid.index(27, 7, 1)];
    const surfaceEnd = (cell: number) => ({ region: REGION_SURFACE, cell }) as const;
    const nestEnd = (cell: number) => ({ region: REGION_NEST, cell }) as const;
    const pathfinder = new Pathfinder(
      [surface, new NavSpace(grid)],
      [{ a: surfaceEnd(west), b: nestEnd(first) }],
      4,
    );
    const out = (x: number, goalX: number) => {
      const ant = { cell: grid.index(x, 1, 1), goal: 0, x: goalX, z: 0 };
      return pathfinder.portalToward(REGION_NEST, REGION_SURFACE, goalX, 0, ant)?.here.cell;
    };
    expect(out(26, 20)).toBe(first);
    pathfinder.openDoor({ a: surfaceEnd(east), b: nestEnd(second) }, { nest: 0.2, surface: 0.5 });
    expect([out(3, -20), out(26, 20)]).toEqual([first, second]);
    // Walking to one, an ant never turns back to the other.
    for (let x = 4; x <= 25; x++) {
      if (out(x, 0) === second) expect(out(x + 1, 0)).toBe(second);
      else expect(out(x - 1, 0)).toBe(first);
    }
    const goal = grid.index(26, 1, 1);
    const home = { cell: surface.cellAt(5, 0), goal, x: 0, z: 0 };
    const into = () => pathfinder.portalToward(REGION_SURFACE, REGION_NEST, 0, 0, home)?.there.cell;
    expect(into()).toBe(second);
    pathfinder.firstDoorOnly = true;
    expect([into(), out(26, 20)]).toEqual([first, first]);
  });

  it('knows no way to a region no portal leads to', () => {
    const { surface, nest } = world();
    const pathfinder = new Pathfinder([surface, nest], [], 2);
    expect(pathfinder.portalBetween(REGION_SURFACE, REGION_NEST)).toBeNull();
  });

  it('looks ahead in a straight line on the surface', () => {
    const { surface, pathfinder } = world();
    const goal = surface.cellAt(15, 0);
    const field = pathfinder.field(REGION_SURFACE, goal);
    const from = surface.cellAt(-15, 0);
    expect(pathfinder.lookahead(REGION_SURFACE, from, field, 0, 4)).toBe(surface.cellAt(5, 0));
  });

  it('leads round an avoid mark, and forgets its fields when the marks change', () => {
    const terrain = new SurfaceTerrain(20, 5, new Float32Array(441));
    const surface = new SurfaceNav(terrain, 5, [], 0);
    const pathfinder = new Pathfinder([surface], [], 4);
    const goal = surface.cellAt(30, 0);
    const start = surface.cellAt(-30, 0);
    const walk = () => {
      const field = pathfinder.field(REGION_SURFACE, goal);
      const cells: number[] = [];
      let cell = start;
      for (let k = 0; k < 60 && cell !== goal && cell >= 0; k++) {
        cell = pathfinder.nextStep(REGION_SURFACE, cell, field, 0);
        cells.push(cell);
      }
      expect(cell).toBe(goal);
      return cells;
    };
    const straight = walk();
    expect(straight.some((cell) => cell === surface.cellAt(0, 0))).toBe(true);
    const builds = pathfinder.builds;
    surface.setAvoided([{ id: 1, kind: 'avoid', x: 0, z: 0, radiusMm: 15 }], 40);
    pathfinder.forget(REGION_SURFACE);
    const round = walk();
    // Built afresh at once, not left stale for a later tick's budget.
    expect(pathfinder.builds).toBe(builds + 1);
    expect(round.every((cell) => (surface.cellCost[cell] ?? 0) === 0)).toBe(true);
    expect(round).not.toContain(surface.cellAt(0, 0));
  });
});
