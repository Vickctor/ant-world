import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { Colony } from '@domain/colony/Colony';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { SUN_BOX, SunChamber } from '@domain/nest/SunChamber';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, type TestRuleContext } from '../../support/ruleFixtures';

/** No zones' moisture: these rules do not ask for it. */
const ZONES = new Float64Array(0);

const STAGES = LASIUS_NIGER.brood.stageDays;
const TOTAL_DAYS = STAGES.egg + STAGES.larva + STAGES.pupa;

function development(capacity = 1000): BroodDevelopment {
  return new BroodDevelopment(
    new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(9).fork('names')), capacity),
  );
}

/** The starting colony with `eggs` freshly laid, and plenty to eat. */
function withEggs(eggs: number): { colony: Colony; context: TestRuleContext } {
  const colony = testColony();
  colony.stores.deposit('protein', mg(1000));
  colony.stores.deposit('sugar', mg(1000));
  colony.brood.lay(eggs, 0, 1, 0);
  return { colony, context: ruleContext(colony) };
}

function days(n: number) {
  return bioMs(n * MS_PER_DAY);
}

describe('BroodDevelopment', () => {
  it('takes an egg through larva and pupa to a worker in the species’ days', () => {
    const { colony, context } = withEggs(3);
    const rule = development();
    const workers = colony.population.countBy('worker');
    applyInSteps(rule, context, days(STAGES.egg - 0.1), 10);
    expect(colony.brood.count(STAGE_EGG)).toBe(3);
    applyInSteps(rule, context, days(0.2), 2);
    expect(colony.brood.count(STAGE_LARVA)).toBe(3);
    applyInSteps(rule, context, days(STAGES.larva), 10);
    expect(colony.brood.count(STAGE_PUPA)).toBe(3);
    applyInSteps(rule, context, days(STAGES.pupa - 0.2), 10);
    expect(colony.brood.total).toBe(3);
    applyInSteps(rule, context, days(0.2), 2);
    expect(colony.brood.total).toBe(0);
    expect(colony.population.countBy('worker')).toBe(workers + 3);
  });

  it('brings the eggs on faster when the nurses carry them where it is warmest (M5-04)', () => {
    const { colony, context } = withEggs(3);
    colony.projects.start('broodCarrying');
    colony.projects.advance(1);
    const rule = development();
    // At 1.1 times the pace, the eggs are larvae a tenth before their usual days.
    applyInSteps(rule, context, days((STAGES.egg / 1.1) * 1.01), 10);
    expect(colony.brood.count(STAGE_LARVA)).toBe(3);
  });

  it('gives every new worker an id, a name of its own and an event, born when it hatched', () => {
    const { colony, context } = withEggs(2);
    const before = new Set(colony.population.agents.map((ant) => ant.name));
    applyInSteps(development(), context, days(TOTAL_DAYS + 1), TOTAL_DAYS + 1);
    const born = colony.population.agents.slice(-2);
    expect(context.told).toEqual(born.map((ant) => ({ type: 'AntHatched', antId: ant.id })));
    for (const ant of born) {
      expect(ant.caste).toBe('worker');
      expect(before.has(ant.name)).toBe(false);
      expect(ant.bornAt).toBeGreaterThanOrEqual(TOTAL_DAYS * MS_PER_DAY);
      expect(ant.bornAt).toBeLessThanOrEqual((TOTAL_DAYS + 1) * MS_PER_DAY);
    }
    expect(born[0]?.name).not.toBe(born[1]?.name);
  });

  it('grows the same in many short steps as in a few long ones', () => {
    const a = withEggs(4);
    const b = withEggs(4);
    applyInSteps(development(), a.context, days(25), 5);
    applyInSteps(development(), b.context, days(25), 25 * 24);
    expect(a.colony.brood.stageAt(0)).toBe(b.colony.brood.stageAt(0));
    expect(a.colony.brood.progressAt(0)).toBeCloseTo(b.colony.brood.progressAt(0), 6);
    expect(a.colony.stores.amount('protein')).toBeCloseTo(b.colony.stores.amount('protein'), 6);
  });

  it('carries a stage’s leftover time into the next one', () => {
    const { colony, context } = withEggs(1);
    // One long step: the egg stage and a day of the larva's.
    development().apply(context, days(STAGES.egg + 1));
    expect(colony.brood.stageAt(0)).toBe(STAGE_LARVA);
    expect(colony.brood.progressAt(0)).toBeCloseTo(1 / STAGES.larva);
  });

  it('feeds the larvae protein and sugar from the stores, and they wait while there is none', () => {
    const { colony, context } = withEggs(10);
    const rule = development();
    applyInSteps(rule, context, days(STAGES.egg), 4);
    expect(colony.brood.count(STAGE_LARVA)).toBe(10);
    const protein = colony.stores.amount('protein');
    applyInSteps(rule, context, days(2), 4);
    const eaten = protein - colony.stores.amount('protein');
    expect(eaten).toBeCloseTo(10 * LASIUS_NIGER.brood.larvaDailyMg.protein * 2, 6);
    const grown = colony.brood.progressAt(0);
    expect(rule.report.fed).toBe(1);

    colony.stores.withdraw('protein', mg(colony.stores.amount('protein')));
    applyInSteps(rule, context, days(5), 5);
    expect(colony.brood.progressAt(0)).toBe(grown);
    expect(rule.report.fed).toBe(0);
    // Half the food: half the growth.
    colony.stores.deposit('protein', mg(10 * LASIUS_NIGER.brood.larvaDailyMg.protein * 0.5));
    rule.apply(context, days(1));
    expect(colony.brood.progressAt(0) - grown).toBeCloseTo(0.5 / STAGES.larva, 6);
  });

  it('grows slower in a cold nest and not at all below the species’ minimum', () => {
    const warm = withEggs(1);
    const cold = withEggs(1);
    cold.context.climate = {
      weather: 'rain',
      nestMoisture: 0.5,
      broodMoisture: 0.5,
      zoneMoisture: ZONES,
    };
    applyInSteps(development(), warm.context, days(5), 5);
    applyInSteps(development(), cold.context, days(5), 5);
    expect(cold.colony.brood.progressAt(0)).toBeLessThan(warm.colony.brood.progressAt(0));
    expect(cold.colony.brood.progressAt(0)).toBeGreaterThan(0);

    const frozen = withEggs(1);
    const rule = new BroodDevelopment(
      new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(1).fork('names')), 99),
    );
    frozen.context.climate = {
      weather: 'rain',
      nestMoisture: 0.5,
      broodMoisture: 0.5,
      zoneMoisture: ZONES,
      // A chamber below the species' lowest temperature (M4-02).
      zoneC: Float64Array.from([8, 8]),
    };
    applyInSteps(rule, frozen.context, days(5), 5);
    expect(frozen.colony.brood.progressAt(0)).toBe(0);
    expect(rule.report.warmth).toBe(0);
  });

  it('lets pupae wait while the colony is full, and hatch once there is room', () => {
    const { colony, context } = withEggs(3);
    const full = colony.population.size + 1;
    const rule = development(full);
    applyInSteps(rule, context, days(TOTAL_DAYS + 1), 20);
    expect(colony.population.size).toBe(full);
    expect(colony.brood.count(STAGE_PUPA)).toBe(2);
    expect(colony.brood.progressAt(0)).toBe(1);
    expect(context.told).toHaveLength(1);
  });

  it('grows bigger workers from richly fed larvae (M2-08)', () => {
    const plain = withEggs(4);
    const rich = withEggs(4);
    rich.colony.projects.start('larvaFeast');
    rich.colony.projects.advance(1);
    const protein = (c: Colony) => c.stores.amount('protein');
    applyInSteps(development(), plain.context, days(TOTAL_DAYS + 1), 200);
    applyInSteps(development(), rich.context, days(TOTAL_DAYS + 1), 200);
    // The well-fed larvae ate more protein.
    expect(protein(rich.colony)).toBeLessThan(protein(plain.colony));
    const newest = (c: Colony) =>
      c.population.agents.filter((ant) => ant.caste === 'worker' && ant.bornAt > 0);
    expect(newest(plain.colony).map((ant) => ant.size)).toEqual([1, 1, 1, 1]);
    const sizes = newest(rich.colony).map((ant) => ant.size);
    expect(sizes).toHaveLength(4);
    // Fed richly for their whole larval stage: most of the upgrade's size.
    for (const size of sizes)
      expect(size).toBeGreaterThan(1 + 0.8 * UPGRADE_BALANCE.upgrades.larvaFeast.sizeGain[0]);
    expect(rich.colony.workerSize).toBeGreaterThan(plain.colony.workerSize);
  });

  it('brings the pupae in the sun chamber on faster in sunshine, in any steps (M3-02b)', () => {
    const SUN = 1;
    const zone = {
      purpose: 'brood' as const,
      x: (SUN_BOX.x0 + SUN_BOX.x1) / 2,
      y: (SUN_BOX.y0 + SUN_BOX.y1) / 2,
      radiusX: (SUN_BOX.x1 - SUN_BOX.x0) / 2,
      radiusY: (SUN_BOX.y1 - SUN_BOX.y0) / 2,
    };
    const zones = [
      { ...zone, x: 0, id: 0 },
      { ...zone, id: SUN },
    ];
    const grown = (weather: 'clear' | 'overcast', steps: number) => {
      const colony = testColony();
      colony.brood.add(STAGE_PUPA, 3, 0, 0);
      colony.brood.add(STAGE_PUPA, 3, 0, SUN);
      const context = ruleContext(colony, {
        weather,
        nestMoisture: 0.4,
        broodMoisture: 0.4,
        zoneMoisture: ZONES,
      });
      const rule = new BroodDevelopment(
        new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(9).fork('names')), 1000),
        new SunChamber(zones),
      );
      applyInSteps(rule, context, days(2), steps);
      const progress = [0, 0];
      for (let k = 0; k < colony.brood.size; k++) {
        progress[colony.brood.zoneAt(k)] = colony.brood.progressAt(k);
      }
      return { nest: progress[0] ?? 0, sun: progress[SUN] ?? 0 };
    };
    const sunny = grown('clear', 1);
    expect(sunny.nest).toBeGreaterThan(0);
    expect(sunny.sun / sunny.nest).toBeGreaterThan(1.2);
    expect(grown('clear', 200).sun).toBeCloseTo(sunny.sun, 9);
    const dull = grown('overcast', 1);
    expect(dull.sun).toBeCloseTo(dull.nest, 9);
  });

  it('lets no young grow in a waterlogged chamber (MS-07)', () => {
    const soaked = withEggs(2);
    const dry = withEggs(2);
    const rule = () =>
      new BroodDevelopment(
        new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(3).fork('names')), 99),
        null,
        0.74,
      );
    const climate = (m: number) => ({
      weather: 'rain' as const,
      nestMoisture: 0.5,
      broodMoisture: 0.5,
      zoneMoisture: Float64Array.from([m]),
    });
    soaked.context.climate = climate(0.8);
    dry.context.climate = climate(0.5);
    applyInSteps(rule(), soaked.context, days(2), 4);
    applyInSteps(rule(), dry.context, days(2), 4);
    expect(soaked.colony.brood.progressAt(0)).toBe(0);
    expect(dry.colony.brood.progressAt(0)).toBeGreaterThan(0);
  });
});
