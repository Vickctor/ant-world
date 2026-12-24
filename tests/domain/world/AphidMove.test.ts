import { APHID_BALANCE } from '@content/balance/aphids';
import { ColonyProjects } from '@domain/projects/ColonyProjects';
import { AphidColonies } from '@domain/world/AphidColony';
import { AphidMove } from '@domain/world/AphidMove';
import { describe, expect, it } from 'vitest';

const MOVE = new AphidMove({ colonies: [2, 3], moveAphids: [6, 10], keepAphids: 4 });

function garden(start: number = APHID_BALANCE.start, made = true) {
  const aphids = AphidColonies.fresh(2, { ...APHID_BALANCE, start }, 1);
  const projects = new ColonyProjects();
  if (made) {
    projects.start('aphidColony');
    projects.advance(1);
  }
  return { aphids, projects };
}

describe('AphidMove', () => {
  it('wants nothing carried before the upgrade is made', () => {
    const { aphids, projects } = garden(APHID_BALANCE.start, false);
    expect(MOVE.target(aphids, projects)).toBe(-1);
    expect(MOVE.wanted(aphids, projects)).toBe(0);
    expect(MOVE.carry(aphids, projects)).toBe(false);
    expect(aphids.byPlant(1)).toBeNull();
  });

  it('carries one aphid at a time to the empty plant until it holds six', () => {
    const { aphids, projects } = garden();
    expect(MOVE.target(aphids, projects)).toBe(1);
    expect(MOVE.wanted(aphids, projects)).toBe(6);
    expect(MOVE.carry(aphids, projects)).toBe(true);
    const settled = aphids.byPlant(1);
    expect(settled?.count).toBe(1);
    expect(settled?.known).toBe(true);
    expect(aphids.byPlant(0)?.count).toBe(APHID_BALANCE.start - 1);
    for (let k = 0; k < 10; k++) MOVE.carry(aphids, projects);
    expect(aphids.byPlant(1)?.count).toBe(6);
    expect(aphids.byPlant(0)?.count).toBe(APHID_BALANCE.start - 6);
    expect(MOVE.wanted(aphids, projects)).toBe(0);
    expect(MOVE.target(aphids, projects)).toBe(-1);
  });

  it('leaves four on the first plant, and carries more once it has grown', () => {
    const { aphids, projects } = garden(7);
    while (MOVE.carry(aphids, projects));
    expect(aphids.byPlant(0)?.count).toBe(4);
    expect(aphids.byPlant(1)?.count).toBe(3);
    aphids.byPlant(0)?.add(2);
    expect(MOVE.wanted(aphids, projects)).toBe(2);
  });

  it('counts the new colony’s own growth: a plant that has grown to six wants no more', () => {
    const { aphids, projects } = garden();
    MOVE.carry(aphids, projects);
    aphids.byPlant(1)?.add(5.5);
    expect(MOVE.wanted(aphids, projects)).toBe(0);
  });
});
