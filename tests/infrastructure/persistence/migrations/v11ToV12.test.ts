import { V11_TO_V12 } from '@infrastructure/persistence/migrations/v11ToV12';
import { describe, expect, it } from 'vitest';

describe('V11_TO_V12', () => {
  it('lays every cohort in the queen’s chamber, and chooses no chamber for any stage yet', () => {
    const ants = [
      { id: 1, caste: 'queen', chamber: 2 },
      { id: 2, caste: 'worker', chamber: 0 },
    ];
    const cohorts = [
      { stage: 'egg', count: 4, laidAt: 0, progress: 0.5 },
      { stage: 'pupa', count: 1, laidAt: -9, progress: 0.1 },
    ];
    const brood = { cohorts, layDebt: 0.3 };
    const colony = { nextAntId: 3, ants, brood };
    const game = { time: {}, world: { nest: null, colony } };
    expect(V11_TO_V12.migrate(game)).toEqual({
      time: {},
      world: {
        nest: null,
        colony: {
          ...colony,
          brood: {
            cohorts: [
              { ...cohorts[0], zone: 2 },
              { ...cohorts[1], zone: 2 },
            ],
            layDebt: 0.3,
            sites: { egg: -1, larva: -1, pupa: -1 },
          },
        },
      },
    });
    // The old data is not changed in place.
    expect(cohorts[0]).not.toHaveProperty('zone');
    expect(brood).not.toHaveProperty('sites');
  });

  it('uses chamber 0 when no queen is found', () => {
    const game = { world: { colony: { ants: [], brood: { cohorts: [{ stage: 'egg' }] } } } };
    const migrated = V11_TO_V12.migrate(game) as typeof game;
    expect(migrated.world.colony.brood.cohorts[0]).toEqual({ stage: 'egg', zone: 0 });
  });

  it('leaves a game without young, and data it cannot read, as they are', () => {
    const game = { world: { colony: { ants: [], brood: null } } };
    expect(V11_TO_V12.migrate(game)).toBe(game);
    expect(V11_TO_V12.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V11_TO_V12.migrate(11)).toBe(11);
    expect(V11_TO_V12.migrate({ world: null })).toEqual({ world: null });
  });
});
