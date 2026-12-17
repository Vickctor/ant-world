import { EntranceSeal, OPEN_SEAL } from '@domain/entrance/EntranceSeal';
import { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import { PROJECT_COMMAND_HANDLERS } from '@domain/projects/projectCommandHandlers';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const { StartProject } = PROJECT_COMMAND_HANDLERS;
const none = { emit: () => {} };

function state(...stamps: ('firstWorker' | 'workers25')[]): SimState {
  const progress = new MilestoneTracker();
  for (const id of stamps) progress.earn(id, 0, none);
  return { colony: testColony(), progress } as unknown as SimState;
}

describe('StartProject', () => {
  it('starts an upgrade once its stamp is earned', () => {
    const s = state();
    expect(StartProject.validate(s, { type: 'StartProject', upgrade: 'larvaFeast' })).toBe(
      'locked',
    );
    const open = state('firstWorker');
    const command = { type: 'StartProject', upgrade: 'larvaFeast' } as const;
    expect(StartProject.validate(open, command)).toBeNull();
    const told: unknown[] = [];
    StartProject.apply(open, command, { emit: (e) => told.push(e) });
    expect(open.colony?.projects.building).toBe('larvaFeast');
    expect(told).toEqual([{ type: 'UpgradeStarted', upgrade: 'larvaFeast' }]);
    expect(StartProject.validate(open, command)).toBe('no-change');
  });

  it('makes one at a time, and turns down what is no upgrade', () => {
    const s = state('firstWorker', 'workers25');
    s.colony?.projects.start('larvaFeast');
    expect(StartProject.validate(s, { type: 'StartProject', upgrade: 'queenCare' })).toBe('busy');
    const bad = { type: 'StartProject', upgrade: 'wings' } as never;
    expect(StartProject.validate(s, bad)).toBe('invalid-value');
  });

  it('opens the self-closing entrance once the entrance was sealed in rain (MS-07b)', () => {
    const s = state();
    const command = { type: 'StartProject', upgrade: 'autoSeal' } as const;
    expect(StartProject.validate(s, command)).toBe('locked');
    const seal = new EntranceSeal({ ...OPEN_SEAL, rainSealed: true });
    const sealed = { ...s, temporary: { seal } } as unknown as SimState;
    expect(StartProject.validate(sealed, command)).toBeNull();
  });
});
