import { CHAIN_BOOK, CHAIN_OPEN } from '@content/missions/chainBook';
import { MISSION_BALANCE } from '@content/missions/missionBook';
import { CHAIN_IDS, chainUnlocks, openChain } from '@domain/missions/Chain';
import { ChainSystem } from '@domain/missions/ChainSystem';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import { ColonyProjects } from '@domain/projects/ColonyProjects';
import { unlocked } from '@domain/projects/upgradeGates';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';

function setup(stamps: string[], upgrades: Partial<Record<string, number>> = {}) {
  const space = { mg: 100 };
  const room = { roomFor: () => space.mg };
  const log = new MissionLog(NO_MISSIONS, MISSION_BALANCE.remembered);
  const stored: [string, number][] = [];
  const state = {
    missions: log,
    progress: { has: (id: string) => stamps.includes(id) },
    colony: {
      population: { size: 20 },
      projects: { level: (id: string) => upgrades[id] ?? 0 },
      stores: { deposit: (resource: string, amount: number) => stored.push([resource, amount]) },
    },
  } as unknown as SimState;
  const system = new ChainSystem({ book: CHAIN_BOOK, open: CHAIN_OPEN, room });
  const look = () => system.update({ state } as never);
  return { log, stored, look, space };
}

describe('the great missions (M10-07)', () => {
  it('lists every goal once, in the book’s order', () => {
    expect(CHAIN_BOOK.map(({ id }) => id)).toEqual([...CHAIN_IDS]);
  });

  it('opens the first three not done', () => {
    expect(openChain(CHAIN_BOOK, ['aphids'], 3).map(({ id }) => id)).toEqual([
      'firstWorker',
      'workers25',
      'insect',
    ]);
  });

  it('rewards an open goal once, with food into the stores', () => {
    const { log, stored, look } = setup(['firstWorker', 'aphids']);
    look();
    look();
    expect(log.chain).toEqual(['firstWorker', 'aphids']);
    expect(stored).toEqual([
      ['sugar', 2],
      ['sugar', 3],
    ]);
    expect(log.chainUnseen).toBe(2);
    log.see();
    expect(log.chainUnseen).toBe(0);
  });

  it('waits with a food reward while the stores have no room for it', () => {
    const { log, stored, look, space } = setup(['firstWorker']);
    space.mg = 1;
    look();
    expect([log.chain, stored]).toEqual([[], []]);
    space.mg = 2;
    look();
    expect(log.chain).toEqual(['firstWorker']);
  });

  it('leaves a goal beyond the open ones until its turn', () => {
    const { log, look } = setup(['year']);
    look();
    expect(log.chain).toEqual([]);
  });

  it('opens an upgrade before its time', () => {
    const projects = new ColonyProjects();
    const facts = {
      stamps: null,
      rainSealed: false,
      workers: 0,
      season: null,
      passages: { has: () => false },
    };
    projects.start('sunChamber');
    projects.advance(1);
    const granted = { has: (id: 'deepChamber') => chainUnlocks(CHAIN_BOOK, ['week'], id) };
    expect(unlocked('deepChamber', projects, facts)).toBe(false);
    expect(unlocked('deepChamber', projects, { ...facts, granted: granted as never })).toBe(true);
    expect(chainUnlocks(CHAIN_BOOK, [], 'deepChamber')).toBe(false);
  });
});
