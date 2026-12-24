import { ANT_UPGRADES } from '@content/balance/antUpgrades';
import { WILD_PASSAGES } from '@content/balance/wildPassages';
import { UPGRADE_IDS } from '@domain/projects/Upgrade';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V47_TO_V48 } from '@infrastructure/persistence/migrations/v47ToV48';
import { describe, expect, it } from 'vitest';

const v47 = (progress: Record<string, number>, building: string | null) => ({
  schemaVersion: 47,
  world: { colony: { projects: { building, progress, richness: 0.5 } } },
});

type Projects = {
  building: string | null;
  levels: Record<string, number>;
  progress: Record<string, number>;
  richness: number;
};
const projectsOf = (raw: unknown) =>
  (raw as { world: { colony: { projects: Projects } } }).world.colony.projects;

describe('V47_TO_V48', () => {
  it('is the step from version 47 to 48', () => {
    expect([V47_TO_V48.from, V47_TO_V48.to]).toEqual([47, 48]);
    expect(MIGRATIONS).toContain(V47_TO_V48);
  });

  it('gives a made upgrade its first level, and lets a half-made one go on (M5-04)', () => {
    const old = v47(
      {
        larvaFeast: 1,
        queenCare: 0.25,
        strongRecruit: 0,
        aphidColony: 1,
        aphidBarn: 0,
        sunChamber: 0,
        autoSeal: 0,
      },
      'queenCare',
    );
    const projects = projectsOf(V47_TO_V48.migrate(old));
    expect(projects.building).toBe('queenCare');
    expect(projects.richness).toBe(0.5);
    expect(projects.levels.larvaFeast).toBe(1);
    expect(projects.levels.aphidColony).toBe(1);
    expect(projects.levels.queenCare).toBe(0);
    expect(projects.progress.larvaFeast).toBe(0);
    expect(projects.progress.queenCare).toBe(0.25);
    // The treasury came in schema 53 (M5-05a), the soldiers in 56 (M8-01b), the ants' own later.
    const later = [
      'treasury',
      'soldierRearing',
      'ruleSlots',
      ...Object.keys({ ...ANT_UPGRADES, ...WILD_PASSAGES }),
    ];
    const ids = UPGRADE_IDS.filter((id) => !later.includes(id)).sort();
    expect(Object.keys(projects.levels).sort()).toEqual(ids);
    expect(Object.keys(projects.progress).sort()).toEqual(ids);
    expect(projects.levels.legHold).toBe(0);
    expect(projects.progress.fullCrop).toBe(0);
  });

  it('leaves a save without a colony as it is', () => {
    const empty = { schemaVersion: 47, world: { colony: null } };
    expect(V47_TO_V48.migrate(empty)).toBe(empty);
  });
});
