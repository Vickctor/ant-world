import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_ROOM, STARTING_COLONY } from '@content/balance/colony';
import { DIFFICULTIES } from '@content/balance/difficulty';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { STAGE_EGG } from '@domain/colony/Brood';
import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import { NestRoom } from '@domain/colony/NestRoom';
import { Population } from '@domain/colony/Population';
import type { LayingPace } from '@domain/colony/Rearing';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { queenNurses } from '@domain/labor/queenNurses';
import {
  ageFactor,
  emptyLayingFactors,
  type LayingFactors,
  QueenLaying,
} from '@domain/rules/QueenLaying';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, SPECIES } from '../../support/ruleFixtures';

/** No zones' moisture: these rules do not ask for it. */
const ZONES = new Float64Array(0);

const LAY = LASIUS_NIGER.brood.laying;
const needs = new NeedsEvaluator(SPECIES, NEEDS_BALANCE);

/** A nest with room for the game's limit, as the starting nest about has (M2-07). */
const ROOM = new NestRoom(null, COLONY_ROOM);

function laying(): QueenLaying {
  return new QueenLaying(BROOD_BALANCE, ROOM, needs);
}

function factors(colony: Colony, at = 0): LayingFactors {
  const context = ruleContext(colony);
  context.bioMs = bioMs(at);
  return laying().factors(context, emptyLayingFactors());
}

/** Eggs laid in `days`, in `steps` steps. */
function eggsIn(colony: Colony, days: number, steps: number): number {
  applyInSteps(laying(), ruleContext(colony), bioMs(days * MS_PER_DAY), steps);
  return colony.brood.count(STAGE_EGG) + colony.brood.layCredit;
}

describe('QueenLaying and her walks (M8-21)', () => {
  it('lays in a brood chamber she is in, and on the eggs’ pile when she is elsewhere', () => {
    const PILE = 1;
    const OTHER_BROOD = 2;
    const STORE = 3;
    const laidIn = (chamber: number) => {
      const colony = testColony(1, PILE);
      colony.brood.setSite(STAGE_EGG, PILE);
      colony.queen?.moveTo(chamber);
      const nursery = { layingFactor: () => 1, keeps: (zone: number) => zone !== STORE };
      const rule = new QueenLaying(BROOD_BALANCE, ROOM, needs, nursery);
      rule.apply(ruleContext(colony), bioMs(MS_PER_DAY));
      expect(colony.brood.count(STAGE_EGG)).toBeGreaterThan(0);
      return colony.brood.zoneAt(0);
    };
    expect(laidIn(PILE)).toBe(PILE);
    expect(laidIn(OTHER_BROOD)).toBe(OTHER_BROOD);
    expect(laidIn(STORE)).toBe(PILE);
  });
});

describe('QueenLaying', () => {
  it('lays a few eggs a day in the starting colony, fed and in her prime', () => {
    const f = factors(testColony());
    const workers = STARTING_COLONY.workers;
    expect(f.size).toBeCloseTo(
      LAY.minPerDay + ((LAY.maxPerDay - LAY.minPerDay) * workers) / (workers + LAY.halfWorkers),
    );
    expect(f.age).toBe(1);
    expect([f.protein, f.sugar, f.water, f.humidity, f.warmth, f.load]).toEqual([1, 1, 1, 1, 1, 1]);
    // Thirteen ants in a nest for 300 hardly crowd it (M2-07).
    expect(f.room).toBeCloseTo(1 - (13 / ROOM.room) ** 2, 12);
    expect(f.perDay).toBeCloseTo(f.size * f.room);
    expect(f.perDay).toBeGreaterThan(3);
    expect(f.perDay).toBeLessThan(6);
  });

  it('lays more as the colony grows, but less than in proportion, towards a ceiling', () => {
    const small = factors(testColony(1, 1, 12)).size;
    const big = factors(testColony(1, 1, 200)).size;
    expect(big).toBeGreaterThan(small * 3);
    expect(big).toBeLessThan((small * 200) / 12);
    expect(big).toBeLessThan(LAY.maxPerDay);
  });

  it('stops without protein, and slows without sugar or water', () => {
    const colony = testColony();
    const protein = colony.stores.amount('protein');
    colony.stores.withdraw('protein', mg(protein));
    expect(factors(colony).protein).toBe(0);
    expect(factors(colony).perDay).toBe(0);
    // A quarter of a full meter: a quarter of the way up to where protein holds her back no
    // more, as a share of that level (M2-09: 80).
    colony.stores.deposit('protein', mg(protein / 4));
    expect(factors(colony).protein).toBeCloseTo(25 / BROOD_BALANCE.laying.protein.fullAt);

    const thirsty = testColony();
    thirsty.stores.withdraw('water', mg(thirsty.stores.amount('water')));
    thirsty.stores.withdraw('sugar', mg(thirsty.stores.amount('sugar')));
    const f = factors(thirsty);
    expect(f.water).toBe(BROOD_BALANCE.laying.water.floor);
    expect(f.sugar).toBe(BROOD_BALANCE.laying.sugar.floor);
    expect(f.perDay).toBeCloseTo(f.size * f.water * f.sugar);
  });

  it('answers to the brood chamber’s humidity and warmth', () => {
    const colony = testColony();
    const context = ruleContext(colony, {
      weather: 'rain',
      nestMoisture: 0,
      broodMoisture: 0,
      zoneMoisture: ZONES,
    });
    const f = laying().factors(context, emptyLayingFactors());
    expect(f.humidity).toBe(BROOD_BALANCE.laying.humidity.floor);
    expect(f.warmth).toBeLessThan(1);
    expect(f.warmth).toBeGreaterThan(0);
    const warm = ruleContext(colony, {
      weather: 'heat',
      nestMoisture: 1,
      broodMoisture: 1,
      zoneMoisture: ZONES,
    });
    expect(laying().factors(warm, emptyLayingFactors()).warmth).toBe(1);
  });

  it('lays less while the workers have many young to nurse', () => {
    const colony = testColony();
    colony.brood.lay(STARTING_COLONY.workers * BROOD_BALANCE.laying.broodPerWorkerHalf, 0, 1, 0);
    expect(factors(colony).load).toBeCloseTo(0.5);
  });

  it('lays less while the nurses do not keep up, nothing without any (M2-02, M11-05)', () => {
    const colony = testColony();
    expect(factors(colony).care).toBe(1);
    colony.brood.setNursing(0, 4);
    expect(factors(colony).care).toBeCloseTo(BROOD_BALANCE.laying.care.floor);
    colony.brood.setNursing(4, 5);
    expect(factors(colony).care).toBe(1);
    colony.brood.setNursing(1, 5);
    const { floor, fullAt } = BROOD_BALANCE.laying.care;
    expect(factors(colony).care).toBeCloseTo(floor + ((1 - floor) * 20) / fullAt);
  });

  it('lays in the queen’s chamber', () => {
    const colony = testColony();
    const queen = colony.queen;
    expect(queen).not.toBeNull();
    laying().apply(ruleContext(colony), bioMs(5 * MS_PER_DAY));
    expect(colony.brood.size).toBeGreaterThan(0);
    expect(colony.brood.zoneAt(0)).toBe(queen?.chamber);
  });

  it('lays less as the nest fills, softly from the start, and nothing when it is full', () => {
    const room = ROOM.room;
    // The queen and a tenth of the room in workers.
    const colony = testColony(1, 1, room / 10 - 1);
    expect(factors(colony).room).toBeCloseTo(0.99);
    // Half full: three quarters. The young have the brood chambers, they take no room here.
    const half = testColony(1, 1, room / 2 - 1);
    expect(factors(half).room).toBeCloseTo(0.75);
    half.brood.lay(room / 2, 0, 1, 0);
    expect(factors(half).room).toBeCloseTo(0.75);
    const full = testColony(1, 1, room - 1);
    expect(factors(full).room).toBe(0);
    expect(factors(full).perDay).toBe(0);
  });

  it('lays less in crowded brood chambers, alike in one step and in many (M3-02c)', () => {
    const crowded = {
      layingFactor: (brood: { total: number }) => Math.max(0, 1 - brood.total / 40),
    };
    const rule = new QueenLaying(BROOD_BALANCE, ROOM, needs, crowded);
    const at = (young: number) => {
      const colony = testColony();
      if (young > 0) colony.brood.add(STAGE_EGG, young, 0, 1);
      return rule.factors(ruleContext(colony), emptyLayingFactors());
    };
    expect(at(0).crowding).toBe(1);
    expect(at(10).perDay).toBeCloseTo(at(10).crowding * (at(0).perDay / at(0).load) * at(10).load);
    expect(at(40).perDay).toBe(0);
    const laid = (steps: number) => {
      const colony = testColony();
      applyInSteps(rule, ruleContext(colony), bioMs(5 * MS_PER_DAY), steps);
      return colony.brood.total + colony.brood.layCredit;
    };
    expect(Math.abs(laid(60) - laid(600))).toBeLessThan(0.5);
  });

  it('comes into lay in her first year and lays less in old age', () => {
    expect(ageFactor(0, LAY)).toBe(LAY.youngShare);
    expect(ageFactor(LAY.primeDays / 2, LAY)).toBeCloseTo((1 + LAY.youngShare) / 2);
    expect(ageFactor(LAY.primeDays, LAY)).toBe(1);
    expect(ageFactor(LAY.declineFromDays, LAY)).toBe(1);
    expect(ageFactor((LAY.declineFromDays + LAY.declineToDays) / 2, LAY)).toBeCloseTo(
      (1 + LAY.floor) / 2,
    );
    expect(ageFactor(LAY.declineToDays * 2, LAY)).toBe(LAY.floor);
    // The starting queen is past her first year.
    const colony = testColony();
    const queen = colony.queen;
    expect(queen && factors(colony, queen.bornAt + 30 * MS_PER_DAY).age).toBe(
      LAY.youngShare + ((1 - LAY.youngShare) * 30) / LAY.primeDays,
    );
  });

  it('ages visibly in kid and normal mode, and on the species’ curve in realistic mode', () => {
    const visible = DIFFICULTIES.normal.queenAgeing;
    expect(DIFFICULTIES.kid.queenAgeing).toEqual(visible);
    expect(DIFFICULTIES.realistic.queenAgeing).toBeNull();
    const colony = testColony();
    const queen = colony.queen;
    if (!queen) throw new Error('a queen expected');
    // The game's tempo: 20 biological days a real one (content/balance/time.ts).
    const realDays = (days: number) => queen.bornAt + (420 + days * 20) * MS_PER_DAY;
    const age = (mode: 'normal' | 'realistic', days: number) => {
      const context = ruleContext(colony, null, mode);
      context.bioMs = bioMs(realDays(days));
      return laying().factors(context, emptyLayingFactors()).age;
    };
    // A month in, she lays as she did; half a year, about three quarters; a year, half.
    expect(age('normal', 25)).toBe(1);
    expect(age('normal', 182)).toBeCloseTo(0.75, 1);
    expect(age('normal', 365)).toBeCloseTo(0.5, 1);
    expect(age('normal', 2 * 365)).toBe(visible?.floor);
    // Realistic mode keeps the sourced curve: still in her prime after a month and half a year.
    expect(age('realistic', 25)).toBe(1);
    expect(age('realistic', 120)).toBe(1);
    expect(age('realistic', 2 * 365)).toBeLessThan(1);
  });

  it('lays nothing without a queen', () => {
    const { population, stores } = testColony();
    const workers = new Population(population.nextId);
    for (const ant of population.agents) if (ant.caste === 'worker') workers.add(ant);
    const colony = new Colony(workers, stores);
    expect(colony.queen).toBeNull();
    expect(factors(colony).perDay).toBe(0);
    expect(eggsIn(colony, 3, 3)).toBe(0);
  });

  it('lays as many eggs in many short steps as in one long one', () => {
    // Hourly steps against minute ones: the nurses' load and the nest's room change with the
    // eggs laid, which one step of days would not see (the game steps 5 minutes at most).
    const one = eggsIn(testColony(), 3, 3 * 24);
    const many = eggsIn(testColony(), 3, 3 * 24 * 60);
    expect(one).toBeGreaterThan(10);
    expect(Math.abs(many - one) / one).toBeLessThan(0.025);
  });

  it('keeps the fraction of an egg for the next step', () => {
    const colony = testColony();
    const context = ruleContext(colony);
    const rule = laying();
    const perDay = rule.factors(context, emptyLayingFactors()).perDay;
    rule.apply(context, bioMs((0.5 / perDay) * MS_PER_DAY));
    expect(colony.brood.total).toBe(0);
    expect(colony.brood.layCredit).toBeCloseTo(0.5);
    rule.apply(context, bioMs((0.6 / perDay) * MS_PER_DAY));
    expect(colony.brood.total).toBe(1);
    expect(colony.brood.layCredit).toBeCloseTo(0.1);
  });
});

describe('QueenLaying and the queen’s special care (M2-08)', () => {
  it('lays more while she gets her extra ration, and more nurses stay with her', () => {
    const plain = testColony();
    const cared = testColony();
    cared.projects.start('queenCare');
    cared.projects.advance(1);
    expect(factors(cared).favour).toBe(1);
    cared.projects.queenFed = 1;
    const care = UPGRADE_BALANCE.upgrades.queenCare;
    const [boost = 0, boost2 = 0] = care.layBoost;
    expect(factors(cared).favour).toBeCloseTo(1 + boost);
    expect(factors(cared).perDay).toBeCloseTo(factors(plain).perDay * (1 + boost));
    // Half her ration, half the boost.
    cared.projects.queenFed = 0.5;
    expect(factors(cared).favour).toBeCloseTo(1 + boost / 2);
    expect(queenNurses(2, plain)).toBe(2);
    expect(queenNurses(2, cared)).toBe(2 + care.extraNurses[0]);
    // Its second level (M5-04): more yet.
    cared.projects.start('queenCare');
    cared.projects.advance(1);
    cared.projects.queenFed = 1;
    expect(factors(cared).favour).toBeCloseTo(1 + boost2);
    expect(queenNurses(2, cared)).toBe(2 + care.extraNurses[1]);
  });
});

describe('QueenLaying and the queen’s condition (M2-03)', () => {
  /** The starting colony, its queen weakened to `condition`. */
  function weakened(condition: number): Colony {
    const colony = testColony();
    colony.queen?.strain(condition - 1);
    return colony;
  }

  it('is not held back by a queen who is well', () => {
    const f = factors(testColony());
    expect(f.health).toBe(1);
    expect(f.perDay).toBeCloseTo(f.size * f.room);
  });

  it('lays in proportion to her condition: a weakened queen lays less', () => {
    const well = factors(testColony());
    const half = factors(weakened(0.5));
    expect(half.health).toBeCloseTo(0.5, 12);
    expect(half.perDay).toBeCloseTo(well.perDay / 2, 9);
    expect(factors(weakened(0.2)).perDay).toBeCloseTo(well.perDay * 0.2, 9);
    // Nothing else changed.
    expect({ ...half, health: 1, perDay: 0 }).toEqual({ ...well, perDay: 0 });
  });

  it('lays nothing at the end of her strength, and again once she recovers', () => {
    const colony = weakened(0);
    expect(factors(colony)).toMatchObject({ health: 0, perDay: 0 });
    expect(eggsIn(colony, 5, 5)).toBe(0);
    colony.queen?.strain(1);
    expect(eggsIn(colony, 5, 5)).toBeGreaterThan(10);
  });

  it('counts her condition together with the other factors', () => {
    const colony = weakened(0.5);
    colony.stores.withdraw('sugar', mg(colony.stores.amount('sugar')));
    const f = factors(colony);
    expect(f.sugar).toBe(BROOD_BALANCE.laying.sugar.floor);
    expect(f.perDay).toBeCloseTo(f.size * 0.5 * f.sugar * f.room, 9);
  });

  it('lays half the eggs over the days with a queen at half her strength', () => {
    const well = eggsIn(testColony(), 3, 72);
    const weak = eggsIn(weakened(0.5), 3, 72);
    // A little more than half: fewer eggs leave the nurses less to do, and she lays a little
    // more for that.
    expect(weak / well).toBeGreaterThan(0.48);
    expect(weak / well).toBeLessThan(0.56);
  });

  it('has no health to speak of without a queen', () => {
    const { population, stores } = testColony();
    const workers = new Population(population.nextId);
    for (const ant of population.agents) if (ant.caste === 'worker') workers.add(ant);
    expect(factors(new Colony(workers, stores)).health).toBe(0);
  });

  describe('at the player’s pace (M8-01a)', () => {
    const { pace, extraEggMg } = BROOD_BALANCE.laying;

    function paced(at: LayingPace): Colony {
      const colony = testColony();
      colony.rearing.setPace(at);
      return colony;
    }

    it('lays less, as usual or more, and everything else holds her back alike', () => {
      const usual = factors(paced('usual'));
      expect(usual.pace).toBe(1);
      expect(factors(paced('restrained')).perDay).toBeCloseTo(usual.perDay * pace.restrained);
      expect(factors(paced('plentiful')).perDay).toBeCloseTo(usual.perDay * pace.plentiful);
      const starved = paced('plentiful');
      starved.stores.withdraw('protein', mg(starved.stores.amount('protein')));
      expect(factors(starved).perDay).toBe(0);
    });

    it('takes food only for the eggs above the usual', () => {
      const spent = (at: LayingPace) => {
        const colony = paced(at);
        const before = colony.stores.amount('protein');
        applyInSteps(laying(), ruleContext(colony), bioMs(MS_PER_DAY / 24), 1);
        return before - colony.stores.amount('protein');
      };
      expect(spent('usual')).toBe(0);
      expect(spent('restrained')).toBe(0);
      const extra = (factors(paced('usual')).perDay * (pace.plentiful - 1)) / 24;
      expect(spent('plentiful')).toBeCloseTo(extra * extraEggMg.protein);
    });

    it('lays at the usual pace while there is no sugar to feed her more', () => {
      const colony = paced('plentiful');
      colony.stores.withdraw('sugar', mg(colony.stores.amount('sugar')));
      const rule = laying();
      applyInSteps(rule, ruleContext(colony), bioMs(1000), 1);
      expect(rule.last.pace).toBe(1);
      expect(rule.last.perDay).toBeCloseTo(factors(colony).perDay / pace.plentiful);
    });

    it('lays about the same in one long step as in many short ones', () => {
      const once = eggsIn(paced('plentiful'), 0.5, 1);
      const often = eggsIn(paced('plentiful'), 0.5, 200);
      expect(Math.abs(once - often) / often).toBeLessThan(0.02);
    });
  });
});

describe('before the first step of the laying rule', () => {
  it('knows of nothing that holds the queen back', () => {
    const { perDay, ...factors } = emptyLayingFactors();
    expect(perDay).toBe(0);
    for (const factor of Object.values(factors)) expect(factor).toBe(1);
  });
});
