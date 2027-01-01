import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { Colony } from '@domain/colony/Colony';
import { CORPSE_POSE_FLOATS } from '@domain/colony/Corpses';
import { CorpseDecay } from '@domain/rules/CorpseDecay';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { bioDays } from '../../support/mortalityFixtures';
import { applyInSteps, ruleContext, type TestRuleContext } from '../../support/ruleFixtures';

const { gardenBioDays, maxInNest } = MORTALITY_BALANCE.corpses;
const MASS = MORTALITY_BALANCE.corpses.massMg.worker;
const POSE = new Array<number>(CORPSE_POSE_FLOATS).fill(0);

function decay(): CorpseDecay {
  return new CorpseDecay(MORTALITY_BALANCE);
}

/**
 * A body of a long dead ant `id` that died on biological day `diedDay`, laid down in `region`
 * (null: not laid down yet).
 */
function body(colony: Colony, id: number, diedDay: number, region: number | null): void {
  colony.corpses.add(id, 'worker', MASS, bioDays(diedDay));
  if (region !== null) colony.corpses.place(id, region, 7, POSE);
}

/** The rule looks at the colony on biological day `day`. */
function lookAt(context: TestRuleContext, day: number): void {
  context.bioMs = bioDays(day);
  decay().apply(context, bioDays(1));
}

const ids = (colony: Colony) => colony.corpses.items.map((corpse) => corpse.id);

describe('CorpseDecay', () => {
  it('takes a body in the garden away after the balance’s days, and not before', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 100, 2, REGION_SURFACE);
    lookAt(context, 2 + gardenBioDays - 0.01);
    expect(ids(colony)).toEqual([100]);
    lookAt(context, 2 + gardenBioDays);
    expect(ids(colony)).toEqual([]);
    // Other animals took it: it is not the nest's waste.
    expect(colony.waste.data()).toEqual({ nestMg: 0, middenMg: 0, mouldMg: 0, apartMg: 0 });
    expect(context.told).toEqual([]);
  });

  it('counts each garden body’s days from its own death', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 100, 0, REGION_SURFACE);
    body(colony, 101, 1, REGION_SURFACE);
    body(colony, 102, 0.5, REGION_SURFACE);
    lookAt(context, gardenBioDays + 0.25);
    expect(ids(colony)).toEqual([101, 102]);
    lookAt(context, gardenBioDays + 0.75);
    expect(ids(colony)).toEqual([101]);
    lookAt(context, gardenBioDays + 1);
    expect(ids(colony)).toEqual([]);
  });

  it('takes a body on a plant like one on the ground', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 100, 0, REGION_PLANT);
    body(colony, 101, 0, REGION_PLANT + 3);
    lookAt(context, gardenBioDays);
    expect(ids(colony)).toEqual([]);
  });

  it('leaves the bodies in the nest where they are, however long', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 100, 0, REGION_NEST);
    body(colony, 101, 0, REGION_NEST);
    lookAt(context, 1_000 * gardenBioDays);
    expect(ids(colony)).toEqual([100, 101]);
    expect(colony.corpses.nestMg).toBeCloseTo(2 * MASS, 12);
    expect(colony.waste.nestMg).toBe(0);
  });

  it('leaves a body nobody has laid down yet: it counts as lying in the nest', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 100, 0, null);
    lookAt(context, 1_000 * gardenBioDays);
    expect(ids(colony)).toEqual([100]);
  });

  it('keeps as many bodies in the nest as the balance says', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    for (let k = 0; k < maxInNest; k++) body(colony, 100 + k, k, REGION_NEST);
    lookAt(context, maxInNest);
    expect(colony.corpses.inNest).toBe(maxInNest);
    expect(colony.waste.nestMg).toBe(0);
  });

  it('turns the oldest bodies beyond the nest’s limit into waste', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    colony.waste.add(0.5);
    for (let k = 0; k < maxInNest + 3; k++) body(colony, 100 + k, k, REGION_NEST);
    lookAt(context, maxInNest + 3);
    expect(colony.corpses.inNest).toBe(maxInNest);
    // The three that died first are gone; nothing of them is lost.
    expect(ids(colony)[0]).toBe(103);
    expect(ids(colony)).toHaveLength(maxInNest);
    expect(colony.waste.nestMg).toBeCloseTo(0.5 + 3 * MASS, 9);
    expect(colony.waste.middenMg).toBe(0);
    // What lies in the nest to be carried out weighs the same as before.
    expect(colony.litterMg).toBeCloseTo(0.5 + (maxInNest + 3) * MASS, 9);
  });

  it('does not count the garden’s bodies against the nest’s limit, nor take them for waste', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    body(colony, 50, 0, REGION_SURFACE);
    body(colony, 51, 0, null);
    for (let k = 0; k < maxInNest; k++) body(colony, 100 + k, 0, REGION_NEST);
    body(colony, 52, 0, REGION_SURFACE);
    lookAt(context, gardenBioDays / 2);
    // One too many inside, with the one not laid down yet: the oldest of them goes.
    expect(ids(colony).slice(0, 3)).toEqual([50, 100, 101]);
    expect(ids(colony)).toHaveLength(maxInNest + 2);
    expect(ids(colony)).toContain(52);
    expect(colony.waste.nestMg).toBeCloseTo(MASS, 12);
  });

  it('does the same in one long step as in many short ones', () => {
    const run = (steps: number) => {
      const colony = testColony();
      const context = ruleContext(colony);
      for (let k = 0; k < maxInNest + 5; k++) body(colony, 100 + k, k - 100, REGION_NEST);
      body(colony, 10, 0, REGION_SURFACE);
      body(colony, 11, 0, null);
      applyInSteps(decay(), context, bioDays(gardenBioDays * 2), steps);
      return { ids: ids(colony), waste: colony.waste.nestMg };
    };
    const inOne = run(1);
    expect(inOne.ids).toHaveLength(maxInNest);
    expect(run(48)).toEqual(inOne);
  });

  it('does nothing in a colony without bodies', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    lookAt(context, 100);
    expect(colony.corpses.items).toEqual([]);
    expect(colony.waste.nestMg).toBe(0);
  });
});
