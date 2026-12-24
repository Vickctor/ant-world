import { ANT_UPGRADES } from '@content/balance/antUpgrades';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { WASTE_BALANCE } from '@content/balance/waste';
import { Colony } from '@domain/colony/Colony';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { AwayTrips } from '@domain/labor/away/AwayTrips';
import { eased, UNSKILLED } from '@domain/projects/antSkills';
import { ColonyProjects, NO_PROJECTS } from '@domain/projects/ColonyProjects';
import { UPGRADE_IDS, UPGRADE_TREES, type UpgradeId } from '@domain/projects/Upgrade';
import { outsideShareOf } from '@domain/projects/upgradeEffects';
import { Metabolism } from '@domain/rules/Metabolism';
import { Spoilage } from '@domain/rules/Spoilage';
import { parseProjects } from '@domain/sim/parseSavedProjects';
import { HU_ANT_UPGRADES } from '@ui/i18n/huAntUpgrades';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { ruleContext, SPECIES } from '../../support/ruleFixtures';

const IDS = Object.keys(ANT_UPGRADES) as (keyof typeof ANT_UPGRADES)[];
const at = (id: UpgradeId, level: number) =>
  new ColonyProjects({ ...NO_PROJECTS, levels: { ...NO_PROJECTS.levels, [id]: level } });

describe('the ants’ own upgrades (M5-04b, ADR-0128)', () => {
  it('are a tree of their own: six branches, one root each, parents in the same branch', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(30);
    const all: Record<string, { branch: string; parent: string | null }> = UPGRADE_BALANCE.upgrades;
    for (const branch of UPGRADE_TREES.ants) {
      const roots = IDS.filter((id) => all[id]?.branch === branch && all[id]?.parent === null);
      expect(roots, branch).toHaveLength(1);
    }
    for (const id of IDS) {
      expect(UPGRADE_IDS).toContain(id);
      expect(UPGRADE_TREES.ants).toContain(all[id]?.branch);
      const parent = all[id]?.parent;
      if (parent) expect(all[parent]?.branch, id).toBe(all[id]?.branch);
      expect(ANT_UPGRADES[id].levels === 3, id).toBe('rare' in ANT_UPGRADES[id]);
    }
  });

  it('have a name of their own each, no two alike', () => {
    const names = IDS.map((id) => HU_ANT_UPGRADES[id].name);
    expect(new Set(names).size).toBe(IDS.length);
  });

  it('each make the ants better at one thing, more with every level', () => {
    expect(new ColonyProjects().skills).toEqual(UNSKILLED);
    const seen = new Set<string>();
    for (const id of IDS) {
      const { levels } = ANT_UPGRADES[id];
      const steps = Array.from({ length: levels + 1 }, (_, level) => at(id, level).skills);
      const keys = Object.keys(UNSKILLED) as (keyof typeof UNSKILLED)[];
      const changed = keys.filter((key) => steps[levels]?.[key] !== UNSKILLED[key]);
      expect(changed, id).toHaveLength(1);
      const key = changed[0] ?? 'walk';
      seen.add(key);
      const values = steps.map((skills) => Math.abs(skills[key] - UNSKILLED[key]));
      for (let k = 1; k <= levels; k++) expect(values[k], id).toBeGreaterThan(values[k - 1] ?? 0);
      for (const skills of steps) expect(skills[key], id).toBeGreaterThanOrEqual(0);
    }
    expect(seen.size).toBe(IDS.length);
  });

  it('count from the moment a level is made', () => {
    const projects = new ColonyProjects();
    projects.start('swiftLegs');
    expect(projects.skills.walk).toBe(1);
    projects.advance(1);
    expect(projects.level('swiftLegs')).toBe(1);
    expect(projects.skills.walk).toBeCloseTo(1.06, 9);
  });

  it('are not made in a save from before them; an older upgrade missing is still an error', () => {
    const old = structuredClone(NO_PROJECTS) as unknown as {
      levels: Record<string, number>;
      progress: Record<string, number>;
    };
    for (const id of IDS) {
      delete old.levels[id];
      delete old.progress[id];
    }
    old.levels.larvaFeast = 2;
    const projects = new ColonyProjects(parseProjects(old));
    expect(projects.level('larvaFeast')).toBe(2);
    expect(projects.skills).toEqual(UNSKILLED);
    delete old.levels.larvaFeast;
    expect(() => parseProjects(old)).toThrow();
  });
});

describe('what the skills do', () => {
  it('a slowdown is felt less, and more go out at night', () => {
    expect(eased(0.5, 1)).toBe(0.5);
    expect(eased(0.5, 0.4)).toBeCloseTo(0.8, 9);
    expect(eased(1, 0.4)).toBe(1);
    expect(outsideShareOf(at('moonShift', 0), 0.2)).toBeCloseTo(0.2, 9);
    expect(outsideShareOf(at('moonShift', 2), 0.2)).toBeCloseTo(0.6, 9);
    expect(outsideShareOf(at('moonShift', 3), 1)).toBe(1);
  });

  it('a haul takes less with better jaws, legs, neck and tongue, away too', () => {
    const trips = new AwayTrips({
      ...{ speedMmPerS: 10, loadedFactor: 0.5, nestLegMm: 50, detour: 1, climbMm: 50 },
      ...{ biteMs: 9_000, drinkMs: 80_000, unloadMs: 20_000, tendRoundMs: 30_000 },
      ...{
        pickMs: 6_000,
        dumpMs: 4_000,
        digMs: 12_000,
        dropMs: 2_000,
        takeMs: 2_000,
        placeMs: 3_000,
        moundMm: 10,
      },
    });
    const bite = trips.haulMs('bite', 50, 1);
    const crop = trips.haulMs('crop', 50, 1);
    const less = (id: UpgradeId, carry: 'bite' | 'crop') => {
      trips.skills = at(id, 1).skills;
      return (carry === 'bite' ? bite : crop) - trips.haulMs(carry, 50, 1);
    };
    expect(less('strongJaws', 'bite')).toBeCloseTo(9_000 * 0.2, 6);
    expect(less('strongJaws', 'crop')).toBe(0);
    expect(less('quickTongue', 'crop')).toBeCloseTo(80_000 * 0.15, 6);
    expect(less('mouthToMouth', 'bite')).toBeCloseTo(20_000 * 0.25, 6);
    // Only the way home, loaded.
    expect(less('strongNeck', 'bite')).toBeCloseTo(20_000 * (1 - 1 / 1.05), 6);
    expect(less('swiftLegs', 'bite')).toBeCloseTo(30_000 * (1 - 1 / 1.06), 6);
  });

  it('thrifty ants burn less sugar, not less protein; the watched food keeps longer', () => {
    const colony = (id: UpgradeId, level: number) =>
      new Colony(
        testColony().population,
        new Stores({ sugar: 100, protein: 100, water: 0 }),
        undefined,
        undefined,
        { projects: at(id, level) },
      );
    const left = (id: UpgradeId, level: number) => {
      const made = colony(id, level);
      new Metabolism().apply(ruleContext(made), bioMs(MS_PER_DAY));
      return made.stores;
    };
    const used = (level: number) => 100 - left('thriftyRest', level).amount('sugar');
    expect(used(3) / used(0)).toBeCloseTo(0.85, 6);
    expect(left('thriftyRest', 3).amount('protein')).toBe(left('thriftyRest', 0).amount('protein'));
    const balance = { ...WASTE_BALANCE.spoilage, fullBioDays: NEEDS_BALANCE.fullBioDays };
    const spoiled = (level: number) => {
      const made = colony('moldWatch', level);
      new Spoilage(balance).apply(ruleContext(made), bioMs(MS_PER_DAY));
      return 100 - made.stores.amount('protein');
    };
    expect(SPECIES.colonyNeed(testColony().population, 'protein')).toBeLessThan(1);
    expect(spoiled(2)).toBeLessThan(spoiled(0));
  });
});
