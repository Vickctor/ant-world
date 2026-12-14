import { ANT_NAME_MAX_LENGTH, Ant, antId, isAntName } from '@domain/colony/Ant';
import { NEW_LIFE } from '@domain/colony/AntLife';
import { Queen } from '@domain/colony/Queen';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { describe, expect, it } from 'vitest';

const hash = (ant: Ant) => new StateHasher().add(ant).digest();

describe('Ant', () => {
  it('knows who it is and how old it is', () => {
    const ant = new Ant(antId(3), 'worker', bioMs(-5 * MS_PER_DAY), 'Morzsa');
    expect([ant.id, ant.caste, ant.name]).toEqual([3, 'worker', 'Morzsa']);
    expect(ant.ageAt(bioMs(MS_PER_DAY))).toBe(6 * MS_PER_DAY);
  });

  it('takes only a usable name, also when renamed', () => {
    expect(isAntName('Fürge Morzsa')).toBe(true);
    for (const bad of ['', '   ', ' Morzsa', 'x'.repeat(ANT_NAME_MAX_LENGTH + 1)]) {
      expect(isAntName(bad)).toBe(false);
      expect(() => new Ant(antId(1), 'worker', bioMs(0), bad)).toThrow(RangeError);
    }
    const ant = new Ant(antId(1), 'worker', bioMs(0), 'Mák');
    expect(() => ant.rename('')).toThrow(RangeError);
    ant.rename('Pötty');
    expect(ant.name).toBe('Pötty');
  });

  it('needs a positive whole id', () => {
    expect(() => new Ant(antId(0), 'worker', bioMs(0), 'Mák')).toThrow(RangeError);
    expect(() => new Ant(antId(1.5), 'worker', bioMs(0), 'Mák')).toThrow(RangeError);
  });

  it('hashes every part of its identity', () => {
    const base = hash(new Ant(antId(1), 'worker', bioMs(0), 'Mák'));
    expect(hash(new Ant(antId(1), 'worker', bioMs(0), 'Mák'))).toBe(base);
    expect(hash(new Ant(antId(2), 'worker', bioMs(0), 'Mák'))).not.toBe(base);
    expect(hash(new Ant(antId(1), 'worker', bioMs(1), 'Mák'))).not.toBe(base);
    expect(hash(new Ant(antId(1), 'worker', bioMs(0), 'Mákszem'))).not.toBe(base);
  });
});

describe('Queen', () => {
  it('is a queen ant that lives in her chamber', () => {
    const queen = new Queen(antId(1), bioMs(0), 'Napfény', 2);
    expect(queen).toBeInstanceOf(Ant);
    expect([queen.caste, queen.chamber]).toEqual(['queen', 2]);
    expect(() => new Queen(antId(1), bioMs(0), 'Napfény', -1)).toThrow(RangeError);
    const other = new Queen(antId(1), bioMs(0), 'Napfény', 0);
    expect(new StateHasher().add(other).digest()).not.toBe(new StateHasher().add(queen).digest());
  });
});

describe('Ant’s story (M2-03)', () => {
  const fresh = () => new Ant(antId(4), 'worker', bioMs(0), 'Mák');

  it('starts unknown to the player, staying, with nothing done', () => {
    const ant = fresh();
    expect([ant.familiar, ant.leaving]).toEqual([false, false]);
    expect(ant.life.data()).toEqual(NEW_LIFE);
  });

  it('becomes familiar when the player looks at it or renames it, for good', () => {
    const met = fresh();
    met.meet();
    expect(met.familiar).toBe(true);
    met.meet();
    expect(met.familiar).toBe(true);
    const renamed = fresh();
    renamed.rename('Pötty');
    expect(renamed.familiar).toBe(true);
    // A name that is turned down changes nothing.
    const refused = fresh();
    expect(() => refused.rename(' ')).toThrow(RangeError);
    expect(refused.familiar).toBe(false);
  });

  it('takes its leave, and stays on its way', () => {
    const ant = fresh();
    ant.takeLeave();
    expect(ant.leaving).toBe(true);
    ant.takeLeave();
    expect(ant.leaving).toBe(true);
    expect(ant.familiar).toBe(false);
  });

  it('comes back from a save with its story', () => {
    const life = { ...NEW_LIFE, loads: 3, outsideMs: 5_000, firstOutAt: 10, firstLoadAt: 20 };
    const ant = new Ant(antId(4), 'worker', bioMs(0), 'Mák', {
      life,
      familiar: true,
      leaving: true,
    });
    expect([ant.familiar, ant.leaving]).toEqual([true, true]);
    expect(ant.life.data()).toEqual(life);
    // Its life is its own: counting on does not touch the saved data.
    ant.life.did('loads', 30);
    expect(life.loads).toBe(3);
    expect(
      () => new Ant(antId(4), 'worker', bioMs(0), 'Mák', { life: { ...life, loads: -1 } }),
    ).toThrow(RangeError);
  });

  it('hashes whether it is familiar or leaving, and what it has done', () => {
    const base = hash(fresh());
    const met = fresh();
    met.meet();
    const leaving = fresh();
    leaving.takeLeave();
    const busy = fresh();
    busy.life.did('feedings', 1);
    const out = fresh();
    out.life.outside(1, 1);
    const hashes = [met, leaving, busy, out].map(hash);
    expect(new Set([base, ...hashes]).size).toBe(5);
  });
});

describe('Queen’s condition (M2-03)', () => {
  const queen = (condition?: number) =>
    new Queen(antId(1), bioMs(0), 'Napfény', 2, condition === undefined ? {} : { condition });

  it('is well unless her story says otherwise', () => {
    expect(queen().condition).toBe(1);
    expect(queen(0.25).condition).toBe(0.25);
    expect(queen(0).condition).toBe(0);
  });

  it('weakens and recovers by the strain, never below 0 or above 1', () => {
    const q = queen();
    q.strain(-0.3);
    expect(q.condition).toBeCloseTo(0.7, 12);
    q.strain(0.1);
    expect(q.condition).toBeCloseTo(0.8, 12);
    q.strain(5);
    expect(q.condition).toBe(1);
    q.strain(-5);
    expect(q.condition).toBe(0);
  });

  it.each([-0.1, 1.1, Number.NaN])('refuses a condition of %s', (condition) => {
    expect(() => queen(condition)).toThrow(RangeError);
  });

  it('keeps her ant’s story too', () => {
    const q = new Queen(antId(1), bioMs(0), 'Napfény', 2, {
      condition: 0.5,
      familiar: true,
      life: { ...NEW_LIFE, feedings: 2 },
    });
    expect([q.familiar, q.leaving, q.condition]).toEqual([true, false, 0.5]);
    expect(q.life.feedings).toBe(2);
  });

  it('hashes her condition', () => {
    const digest = (q: Queen) => new StateHasher().add(q).digest();
    expect(digest(queen(0.5))).toBe(digest(queen(0.5)));
    expect(digest(queen(0.5))).not.toBe(digest(queen()));
    const strained = queen();
    strained.strain(-0.5);
    expect(digest(strained)).toBe(digest(queen(0.5)));
  });
});
