import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { Ant } from '@domain/colony/Ant';
import type { Colony } from '@domain/colony/Colony';
import { UNPLACED } from '@domain/colony/Corpses';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { Aging, lifespanLuck } from '@domain/rules/Aging';
import { describe, expect, it } from 'vitest';
import { bioDays, colonyOfAges, departures } from '../../support/mortalityFixtures';
import {
  applyInSteps,
  POLICIES,
  ruleContext,
  SPECIES,
  type TestRuleContext,
} from '../../support/ruleFixtures';

const SEED = 7;
const MASS = MORTALITY_BALANCE.corpses.massMg;
const WORKER = LASIUS_NIGER.lifespan.worker;
const QUEEN = LASIUS_NIGER.lifespan.queen;
/** Days by which every worker, and every queen, has outlived the longest lifespan. */
const WORKERS_GONE = 10 * WORKER.scaleDays;
const QUEEN_GONE = 10 * QUEEN.scaleDays;

function aging(seed = SEED): Aging {
  return new Aging(seed, MORTALITY_BALANCE);
}

/** A queen and `workers` workers, all hatched at biological time 0, in `mode`. */
function hatchedNow(
  workers: number,
  mode: DifficultyId = 'normal',
): { colony: Colony; context: TestRuleContext } {
  const colony = colonyOfAges(new Array<number>(workers).fill(0), 0);
  return { colony, context: ruleContext(colony, null, mode) };
}

/** The rule looks at the colony on biological day `day`. */
function lookAt(context: TestRuleContext, day: number, rule = aging()): void {
  context.bioMs = bioDays(day);
  rule.apply(context, bioDays(1));
}

const lifespan = (ant: Ant) => aging().lifespanOf({ species: SPECIES }, ant);
const workers = (colony: Colony) => colony.population.agents.filter((a) => a.caste === 'worker');
/** The colony's workers, the one with the shortest life ahead first. */
const byLifespan = (colony: Colony) => workers(colony).sort((a, b) => lifespan(a) - lifespan(b));
const leaving = (colony: Colony) => workers(colony).filter((ant) => ant.leaving);

/** The mean of a Weibull lifespan curve, from its survival curve (the area under it). */
function weibullMean(curve: { readonly scaleDays: number; readonly shape: number }): number {
  const steps = 60_000;
  const dt = (6 * curve.scaleDays) / steps;
  let area = 0;
  for (let k = 0; k < steps; k++) {
    area += Math.exp(-((((k + 0.5) * dt) / curve.scaleDays) ** curve.shape)) * dt;
  }
  return area;
}

describe('lifespanLuck', () => {
  it('gives every ant its own draw between 0 and 1', () => {
    const draws = Array.from({ length: 2_000 }, (_, k) => lifespanLuck(SEED, k + 1));
    for (const luck of draws) {
      expect(luck).toBeGreaterThan(0);
      expect(luck).toBeLessThan(1);
    }
    expect(new Set(draws).size).toBe(draws.length);
  });

  it('gives the same draw for the same seed and id, another for another seed', () => {
    expect(lifespanLuck(SEED, 5)).toBe(lifespanLuck(SEED, 5));
    expect(lifespanLuck(SEED, 5)).not.toBe(lifespanLuck(SEED + 1, 5));
    expect(lifespanLuck(SEED, 5)).not.toBe(lifespanLuck(SEED, 6));
  });

  it('keeps the draw stable across versions (the ants of a saved game depend on it)', () => {
    expect([1, 2, 3, 300].map((id) => lifespanLuck(12345, id))).toMatchInlineSnapshot(`
      [
        0.17737890186253935,
        0.9291220068698749,
        0.3946627347031608,
        0.44920694397296757,
      ]
    `);
  });

  it('draws evenly', () => {
    const n = 20_000;
    let sum = 0;
    const quarters = [0, 0, 0, 0];
    for (let id = 1; id <= n; id++) {
      const luck = lifespanLuck(SEED, id);
      sum += luck;
      const q = Math.floor(luck * 4);
      quarters[q] = (quarters[q] ?? 0) + 1;
    }
    expect(sum / n).toBeGreaterThan(0.49);
    expect(sum / n).toBeLessThan(0.51);
    for (const count of quarters) {
      expect(count / n).toBeGreaterThan(0.235);
      expect(count / n).toBeLessThan(0.265);
    }
  });
});

describe('Aging: how long an ant lives', () => {
  it('reads each ant’s lifespan off the species’ curve at the ant’s own draw', () => {
    const { colony, context } = hatchedNow(5);
    const rule = aging();
    for (const ant of colony.population.agents) {
      expect(rule.lifespanOf(context, ant)).toBe(
        SPECIES.lifespanDays(ant.caste, lifespanLuck(SEED, ant.id)),
      );
    }
    const spans = workers(colony).map(lifespan);
    expect(new Set(spans).size).toBe(spans.length);
  });

  it('gives the same ant the same lifespan in the same game, another in another game', () => {
    const [ant] = workers(hatchedNow(1).colony);
    if (!ant) throw new Error('a worker expected');
    expect(aging(SEED).lifespanOf({ species: SPECIES }, ant)).toBe(lifespan(ant));
    expect(aging(SEED + 1).lifespanOf({ species: SPECIES }, ant)).not.toBe(lifespan(ant));
  });

  it.each([
    ['worker', WORKER],
    ['queen', QUEEN],
  ] as const)('spreads the %ss’ lifespans as the species’ curve says', (caste, curve) => {
    const n = 20_000;
    let sum = 0;
    let deadByScale = 0;
    for (let id = 1; id <= n; id++) {
      const days = SPECIES.lifespanDays(caste, lifespanLuck(SEED, id));
      sum += days;
      if (days <= curve.scaleDays) deadByScale++;
    }
    // 63 % are dead by the curve's scale, and the mean is the curve's.
    expect(deadByScale / n).toBeGreaterThan(1 - 1 / Math.E - 0.015);
    expect(deadByScale / n).toBeLessThan(1 - 1 / Math.E + 0.015);
    expect(Math.abs(sum / n - weibullMean(curve)) / weibullMean(curve)).toBeLessThan(0.02);
  });
});

describe('Aging in normal mode', () => {
  it('lets an ant die when its age reaches its lifespan, and not before', () => {
    const { colony, context } = hatchedNow(8);
    const [first, second] = byLifespan(colony);
    if (!first || !second) throw new Error('two workers expected');
    const span = lifespan(first);
    expect(lifespan(second)).toBeGreaterThan(span + 1);
    lookAt(context, span - 0.01);
    expect(context.told).toEqual([]);
    expect(colony.population.size).toBe(9);
    lookAt(context, span + 0.01);
    expect(context.told).toEqual([
      {
        type: 'AntDeparted',
        antId: first.id,
        caste: 'worker',
        cause: 'age',
        familiar: false,
        favourite: false,
      },
    ]);
    expect(colony.population.byId(first.id)).toBeNull();
    expect(colony.population.size).toBe(8);
    expect(colony.corpses.items).toEqual([
      expect.objectContaining({
        id: first.id,
        caste: 'worker',
        massMg: MASS.worker,
        diedAt: context.bioMs,
        region: UNPLACED,
      }),
    ]);
  });

  it('counts an ant’s age from its hatching, whenever that was', () => {
    // The same game, its ants hatched a hundred days before it began.
    const colony = colonyOfAges(new Array<number>(8).fill(100), 0);
    const context = ruleContext(colony);
    const [first] = byLifespan(colony);
    if (!first) throw new Error('a worker expected');
    lookAt(context, lifespan(first) - 100.01);
    expect(context.told).toEqual([]);
    lookAt(context, lifespan(first) - 99.99);
    expect(departures(context.told).map((event) => event.antId)).toEqual([first.id]);
  });

  it('wears an ant by the time it spent outside: it dies sooner than one that stayed in', () => {
    expect(SPECIES.outsideWear).toBeGreaterThan(0);
    /** The same ant in the same game, having spent `outsideDays` outside the nest. */
    const twin = (outsideDays: number) => {
      const made = hatchedNow(8);
      const [ant] = byLifespan(made.colony);
      if (!ant) throw new Error('a worker expected');
      ant.life.outside(bioDays(outsideDays), 0);
      return { ...made, ant };
    };
    const span = lifespan(twin(0).ant);
    const outsideDays = span / 4;
    const wornOutAt = span - SPECIES.outsideWear * outsideDays;
    const forager = twin(outsideDays);
    const homebody = twin(0);
    for (const { context } of [forager, homebody]) lookAt(context, wornOutAt - 0.01);
    expect(forager.context.told).toEqual([]);
    for (const { context } of [forager, homebody]) lookAt(context, wornOutAt + 0.01);
    expect(departures(forager.context.told).map((event) => event.antId)).toEqual([forager.ant.id]);
    expect(departures(forager.context.told)[0]?.cause).toBe('age');
    // The one of the same age that stayed in lives on, to its full span.
    expect(homebody.context.told).toEqual([]);
    lookAt(homebody.context, span - 0.01);
    expect(homebody.context.told).toEqual([]);
    lookAt(homebody.context, span + 0.01);
    expect(departures(homebody.context.told).map((e) => e.antId)).toEqual([homebody.ant.id]);
  });

  it('remembers an old ant the player knew', () => {
    const { colony, context } = hatchedNow(8);
    const [first] = byLifespan(colony);
    if (!first) throw new Error('a worker expected');
    first.meet();
    lookAt(context, lifespan(first) + 1);
    expect(context.told).toEqual([
      {
        type: 'AntDeparted',
        antId: first.id,
        caste: 'worker',
        cause: 'age',
        familiar: true,
        favourite: false,
      },
    ]);
    expect(colony.departed.byId(first.id)).toMatchObject({ cause: 'age', leftAt: context.bioMs });
  });

  it('spares the last workers, however old', () => {
    const last = POLICIES.normal.lastWorkers;
    const { colony, context } = hatchedNow(last + 4);
    lookAt(context, WORKERS_GONE);
    expect(workers(colony)).toHaveLength(last);
    expect(departures(context.told)).toHaveLength(4);
    lookAt(context, 2 * WORKERS_GONE);
    expect(workers(colony)).toHaveLength(last);
    expect(context.told.some((event) => event.type === 'ColonyEnded')).toBe(false);
  });

  it('does not let the queen die of old age', () => {
    const { colony, context } = hatchedNow(5);
    lookAt(context, QUEEN_GONE);
    expect(colony.queen).not.toBeNull();
    expect(colony.queen?.leaving).toBe(false);
    expect(departures(context.told).every((event) => event.caste === 'worker')).toBe(true);
  });

  it('notices in one long step what many short ones do: a threshold on time', () => {
    const survivors = (steps: number) => {
      const { colony, context } = hatchedNow(40);
      applyInSteps(aging(), context, bioDays(WORKER.scaleDays), steps);
      return workers(colony).map((ant) => ant.id);
    };
    const inOne = survivors(1);
    expect(inOne.length).toBeGreaterThan(5);
    expect(inOne.length).toBeLessThan(25);
    expect(survivors(WORKER.scaleDays)).toEqual(inOne);
    expect(survivors(24 * WORKER.scaleDays)).toEqual(inOne);
  });
});

describe('Aging in kid mode', () => {
  it('does not kill an old ant: it sets out to leave the garden', () => {
    const { colony, context } = hatchedNow(8, 'kid');
    const [first, second] = byLifespan(colony);
    if (!first || !second) throw new Error('two workers expected');
    expect(lifespan(second)).toBeGreaterThan(lifespan(first) + 1);
    lookAt(context, lifespan(first) - 0.01);
    expect(leaving(colony)).toEqual([]);
    lookAt(context, lifespan(first) + 0.01);
    expect(leaving(colony)).toEqual([first]);
    // It is still one of the colony's ants: the work walks it out.
    expect(colony.population.byId(first.id)).toBe(first);
    expect(context.told).toEqual([]);
    expect(colony.corpses.items).toEqual([]);
    expect(colony.departed.items).toEqual([]);
  });

  it('leaves an ant that is on its way alone', () => {
    const { colony, context } = hatchedNow(8, 'kid');
    const [first] = byLifespan(colony);
    if (!first) throw new Error('a worker expected');
    lookAt(context, lifespan(first) + 0.01);
    lookAt(context, lifespan(first) + 0.5);
    expect(leaving(colony)).toEqual([first]);
    expect(colony.population.size).toBe(9);
    expect(context.told).toEqual([]);
  });

  it('keeps the last workers home, counting only those that stay', () => {
    const last = POLICIES.kid.lastWorkers;
    const { colony, context } = hatchedNow(last + 2, 'kid');
    lookAt(context, WORKERS_GONE);
    expect(leaving(colony)).toHaveLength(2);
    expect(workers(colony)).toHaveLength(last + 2);
    // Once the two have walked away, nobody else follows them.
    for (const ant of leaving(colony)) {
      colony.lose(ant, 'farewell', context.bioMs, MASS.worker, context.events);
    }
    lookAt(context, 2 * WORKERS_GONE);
    expect(workers(colony)).toHaveLength(last);
    expect(leaving(colony)).toEqual([]);
  });

  it('keeps the queen, however old', () => {
    const { colony, context } = hatchedNow(5, 'kid');
    lookAt(context, QUEEN_GONE);
    expect(colony.queen).not.toBeNull();
    expect(colony.queen?.leaving).toBe(false);
    expect(context.told).toEqual([]);
  });
});

describe('Aging in realistic mode', () => {
  it('lets the queen die of old age, at her own lifespan', () => {
    const { colony, context } = hatchedNow(0, 'realistic');
    const queen = colony.queen;
    if (!queen) throw new Error('a queen expected');
    const span = lifespan(queen);
    expect(span).toBe(SPECIES.lifespanDays('queen', lifespanLuck(SEED, queen.id)));
    lookAt(context, span - 0.01);
    expect(colony.queen).toBe(queen);
    lookAt(context, span + 0.01);
    expect(colony.queen).toBeNull();
    expect(context.told).toEqual([
      {
        type: 'AntDeparted',
        antId: queen.id,
        caste: 'queen',
        cause: 'age',
        familiar: true,
        favourite: false,
      },
      { type: 'ColonyEnded' },
    ]);
    expect(colony.corpses.byId(queen.id)).toMatchObject({ caste: 'queen', massMg: MASS.queen });
    expect(colony.departed.byId(queen.id)).toMatchObject({ cause: 'age' });
  });

  it('spares nobody: the last workers die of old age too', () => {
    const { colony, context } = hatchedNow(5, 'realistic');
    lookAt(context, WORKERS_GONE);
    expect(workers(colony)).toEqual([]);
    expect(departures(context.told)).toHaveLength(colony.queen ? 5 : 6);
    lookAt(context, QUEEN_GONE);
    expect(colony.population.size).toBe(0);
    expect(context.told.filter((event) => event.type === 'ColonyEnded')).toHaveLength(1);
    expect(context.told.at(-1)).toEqual({ type: 'ColonyEnded' });
    expect(departures(context.told).every((event) => event.cause === 'age')).toBe(true);
  });

  it('ages the ants slower in the cold, by the colony’s appetite (M4-02)', () => {
    const warm = hatchedNow(30);
    const cold = hatchedNow(30);
    cold.colony.appetite = 0.25;
    const shortest = byLifespan(warm.colony)[0];
    if (!shortest) throw new Error('a worker expected');
    const days = 1.05 * lifespan(shortest);
    applyInSteps(aging(), warm.context, bioDays(days), 50);
    applyInSteps(aging(), cold.context, bioDays(days), 7);
    expect(workers(warm.colony).length).toBeLessThan(30);
    expect(workers(cold.colony).length).toBe(30);
    const spared = cold.colony.population.agents[1]?.life.chillMs ?? 0;
    expect(spared).toBeCloseTo(bioDays(days) * 0.75, 3);
  });

  it('holds workers past their time through an absence, and lets them go one by one after', () => {
    const { colony, context } = hatchedNow(60);
    colony.heldWorkers = 50;
    lookAt(context, WORKERS_GONE);
    expect(workers(colony)).toHaveLength(50);
    // The player is back: they do not all go at once.
    colony.heldWorkers = 0;
    lookAt(context, WORKERS_GONE + 1);
    expect(workers(colony).length).toBeGreaterThan(40);
    lookAt(context, WORKERS_GONE + MORTALITY_BALANCE.heldDays + 1);
    expect(workers(colony)).toHaveLength(3);
  });
});
