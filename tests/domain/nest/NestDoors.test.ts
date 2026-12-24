import { nestArchitect } from '@app/zoneFollowers';
import { WORKS_BALANCE } from '@content/balance/works';
import { DigPlan } from '@domain/nest/DigPlan';
import { doorCommandHandlers } from '@domain/nest/doorCommandHandlers';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { type Door, isDoorMark, NestDoors } from '@domain/nest/NestDoors';
import type { SimState } from '@domain/sim/SimState';
import { AIR } from '@domain/soil/SoilMaterial';
import { Earthworks } from '@domain/works/Earthworks';
import { describe, expect, it } from 'vitest';
import { carvedGrid, MATERIALS } from '../../support/soilFixtures';
import { RecordingSink } from '../../support/testSimulation';

const RULES = WORKS_BALANCE.secondEntrance;
const HOME = { x: 30, z: 35 };

describe('NestDoors', () => {
  it('has the entrance, and the second one once it is dug', () => {
    const doors = new NestDoors(RULES, HOME);
    const followed: Door[] = [];
    doors.follow((door) => followed.push(door));
    expect([doors.list.length, followed.length]).toEqual([1, 0]);
    doors.open(30);
    doors.open(120);
    expect(doors.second).toEqual({ xVoxel: 30, x: -60, z: 35 });
    doors.follow((door) => followed.push(door));
    expect(followed).toEqual([doors.second, doors.second]);
  });

  it('knows the nearest in the garden and above a column of the slice', () => {
    const doors = new NestDoors(RULES, HOME, 30);
    expect(doors.nearest(-100, 0).xVoxel).toBe(30);
    expect(doors.nearest(100, 0)).toBe(doors.first);
    expect(doors.awayMm(-60, 45)).toBe(10);
    expect([doors.above(20).xVoxel, doors.above(100).xVoxel]).toEqual([30, 75]);
  });

  it('is saved among the earthworks, and leaves the hash of a game without it alone', () => {
    const works = new Earthworks(null, WORKS_BALANCE, HOME);
    expect([works.stirred, works.data().secondEntrance]).toEqual([false, null]);
    works.doors.open(30);
    expect([works.stirred, works.data().secondEntrance]).toEqual([true, 30]);
    const loaded = new Earthworks(works.data(), WORKS_BALANCE, HOME);
    expect(loaded.doors.second?.xVoxel).toBe(30);
  });

  it('has the rampart keep out half as much of the rain with two', () => {
    const { pellets, keepsOut } = WORKS_BALANCE.rampart;
    const works = new Earthworks(
      { rampart: pellets, depots: [], robbedDay: null, secondEntrance: null },
      WORKS_BALANCE,
      HOME,
    );
    expect(works.keepsOut).toBeCloseTo(keepsOut);
    works.doors.open(30);
    expect(works.keepsOut).toBeCloseTo(keepsOut / 2);
  });
});

/** The slice with the first shaft down to a deep hollow. */
function nest() {
  const { widthVoxels, heightVoxels, firstXVoxel } = RULES;
  const grid = carvedGrid(widthVoxels, heightVoxels, 6, (x, y, z) => {
    if (z < 3) return false;
    return Math.abs(x - firstXVoxel) <= 1 ? y >= 40 : y >= 40 && y < 44 && x > 40 && x < 100;
  });
  const works = new Earthworks(null, WORKS_BALANCE, HOME);
  const digging = new NestDigging(NO_DIGGING);
  return { grid, works, digging, architect: nestArchitect(grid, MATERIALS) };
}

describe('MarkEntrance', () => {
  function handler(free = true) {
    const parts = nest();
    const state = { works: parts.works, digging: parts.digging } as unknown as SimState;
    const { MarkEntrance } = doorCommandHandlers(parts.architect, () => free);
    const check = (x: number) => MarkEntrance.validate(state, { type: 'MarkEntrance', x });
    const mark = (x: number) =>
      MarkEntrance.apply(state, { type: 'MarkEntrance', x }, new RecordingSink());
    return { ...parts, check, mark };
  }

  it('refuses a place at the sides, by the entrance, or where nothing can stand', () => {
    const { check } = handler();
    expect(check(1.5)).toBe('invalid-value');
    expect(check(2)).toBe('outside-nest');
    expect(check(60)).toBe('near-entrance');
    expect(check(30)).toBeNull();
    expect(handler(false).check(30)).toBe('outside-garden');
  });

  it('refuses a place by a depot', () => {
    const { works, check } = handler();
    works.place(1, works.doors.gardenX(30) + 10, HOME.z);
    expect(check(30)).toBe('too-close');
  });

  it('marks one shaft, and no more', () => {
    const { digging, check, mark, works } = handler();
    mark(30);
    const [shaft] = digging.marks;
    expect(shaft).toMatchObject({ x0: 29, x1: 31, y1: 99, purpose: null });
    expect(shaft && isDoorMark(shaft, RULES.heightVoxels)).toBe(true);
    expect(check(120)).toBe('no-change');
    digging.remove(shaft?.id ?? 0);
    works.doors.open(30);
    expect(check(120)).toBe('no-change');
  });
});

describe('DigPlan with a way out', () => {
  it('comes to its foot from the nearest hollow, and opens it when it is dug', () => {
    const { grid, works, digging } = nest();
    const plan = new DigPlan({
      ...{ grid, materials: MATERIALS, digging, doors: works.doors },
      shape: { chamberDepthVoxels: 3, tunnelDepthVoxels: 3, tunnelRadiusVoxels: 1 },
      floor: { isWalkable: (cell) => grid.material(cell) === AIR, nearestWalkable: () => -1 },
    });
    const box = works.doors.box(30);
    digging.add(box.x0, box.y0, box.x1, box.y1);
    const sink = new RecordingSink();
    let highest = 0;
    for (let n = 0; n < 20_000 && plan.retireDone(sink) === 0; n++) {
      const cell = plan.front(0);
      const [x, y] = [cell % grid.sx, Math.floor(cell / grid.sx) % grid.sy];
      if (x > box.x1) highest = Math.max(highest, y);
      grid.set(cell, AIR);
    }
    expect(works.doors.second?.xVoxel).toBe(30);
    expect(sink.events).toMatchObject([{ type: 'EntranceDug', x: 30 }]);
    expect(highest).toBeLessThanOrEqual(box.y0 + 2);
    expect(digging.marks).toEqual([]);
  });
});
