import { EntranceSeal, OPEN_SEAL } from '@domain/entrance/EntranceSeal';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import type { StampId } from '@domain/progress/Stamp';
import { PROJECT_COMMAND_HANDLERS } from '@domain/projects/projectCommandHandlers';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const { StartProject } = PROJECT_COMMAND_HANDLERS;
const none = { emit: () => {} };

function state(points: number, ...stamps: StampId[]): SimState {
  const progress = new MilestoneTracker();
  for (const id of stamps) progress.earn(id, 0, none);
  const missions = new MissionLog({ ...NO_MISSIONS, points }, 0);
  return { colony: testColony(), progress, missions } as unknown as SimState;
}

const start = (upgrade: 'larvaFeast' | 'queenCare' | 'autoSeal' | 'broodCarrying') =>
  ({ type: 'StartProject', upgrade }) as const;

describe('StartProject', () => {
  it('begins a root once its stamp is earned, for its points (M5-04)', () => {
    expect(StartProject.validate(state(5), start('larvaFeast'))).toBe('locked');
    expect(StartProject.validate(state(0, 'firstWorker'), start('larvaFeast'))).toBe(
      'too-few-points',
    );
    const open = state(3, 'firstWorker');
    expect(StartProject.validate(open, start('larvaFeast'))).toBeNull();
    const told: unknown[] = [];
    StartProject.apply(open, start('larvaFeast'), { emit: (e) => told.push(e) });
    expect(open.colony?.projects.building).toBe('larvaFeast');
    expect(open.missions?.points).toBe(2);
    expect(told).toEqual([{ type: 'UpgradeStarted', upgrade: 'larvaFeast' }]);
    expect(StartProject.validate(open, start('larvaFeast'))).toBe('no-change');
  });

  it('asks the second level’s price, then rare materials for the third (M5-05b)', () => {
    const s = state(10, 'firstWorker');
    StartProject.apply(s, start('larvaFeast'), none);
    s.colony?.projects.advance(1);
    StartProject.apply(s, start('larvaFeast'), none);
    expect(s.missions?.points).toBe(7);
    s.colony?.projects.advance(1);
    expect(StartProject.validate(s, start('larvaFeast'))).toBe('too-few-materials');
    s.colony?.treasury.deposit('violetSeed', 7);
    expect(StartProject.validate(s, start('larvaFeast'))).toBe('too-few-materials');
    s.colony?.treasury.deposit('chitin', 4);
    expect(StartProject.validate(s, start('larvaFeast'))).toBeNull();
    StartProject.apply(s, start('larvaFeast'), none);
    expect(s.missions?.points).toBe(3);
    expect(s.colony?.treasury.toData()).toEqual({
      resin: 0,
      needles: 0,
      violetSeed: 1,
      chitin: 0,
    });
    s.colony?.projects.advance(1);
    expect(StartProject.validate(s, start('larvaFeast'))).toBe('no-change');
  });

  it('opens a child after its parent’s first level and its own condition', () => {
    const s = state(5, 'firstWorker');
    expect(StartProject.validate(s, start('broodCarrying'))).toBe('locked');
    s.colony?.projects.start('larvaFeast');
    s.colony?.projects.advance(1);
    expect(StartProject.validate(s, start('broodCarrying'))).toBe('locked');
    const pupa = state(5, 'firstWorker', 'firstPupa');
    pupa.colony?.projects.start('larvaFeast');
    pupa.colony?.projects.advance(1);
    expect(StartProject.validate(pupa, start('broodCarrying'))).toBeNull();
  });

  it('makes one at a time, and turns down what is no upgrade', () => {
    const s = state(5, 'firstWorker', 'workers25');
    s.colony?.projects.start('larvaFeast');
    expect(StartProject.validate(s, start('queenCare'))).toBe('busy');
    const bad = { type: 'StartProject', upgrade: 'wings' } as never;
    expect(StartProject.validate(s, bad)).toBe('invalid-value');
  });

  it('opens the self-closing entrance once the entrance was sealed in rain (MS-07b)', () => {
    const s = state(5, 'firstPupa');
    s.colony?.projects.start('sunChamber');
    s.colony?.projects.advance(1);
    expect(StartProject.validate(s, start('autoSeal'))).toBe('locked');
    const seal = new EntranceSeal({ ...OPEN_SEAL, rainSealed: true });
    const sealed = { ...s, temporary: { seal } } as unknown as SimState;
    expect(StartProject.validate(sealed, start('autoSeal'))).toBeNull();
  });
});
