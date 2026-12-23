import { HUNT_BALANCE } from '@content/balance/hunt';
import { HUNT_ODDS, huntOdds } from '@domain/hunt/HuntBalance';
import { STRUGGLE_FREE, STRUGGLE_HURT, STRUGGLE_KILLED, Struggle } from '@domain/hunt/Struggle';
import { Prey } from '@domain/prey/Prey';
import { PREY_KINDS, type PreyKind } from '@domain/prey/PreyBalance';
import { describe, expect, it } from 'vitest';

/** The spider hunts back: it has rules of its own (MS-11). */
const INSECTS = PREY_KINDS.filter((kind) => kind !== 'spider');

const insect = (kind: PreyKind, id = 32) =>
  new Prey({
    ...{ id, kind, arrivesAt: 0, leavesAt: 1e9 },
    ...{ plant: -1, entryCell: 0, exitCell: 1 },
  });

/** One whole fight of `ants` ants in steps of `stepMs`; a lost ant holds on no more. */
function fight(
  kind: PreyKind,
  ants: number,
  seed: number,
  { stepMs = 100, toll = 1, odds = { kill: 1, loss: 1, slip: 1 } } = {},
) {
  const struggle = new Struggle(seed, HUNT_BALANCE, toll);
  const prey = insect(kind, 32 + seed);
  let grip = ants;
  let lost = 0;
  let ms = 0;
  const victims: number[] = [];
  while (grip > 0) {
    let left = stepMs;
    while (left > 0 && grip > 0) {
      prey.ringed = grip;
      const event = struggle.advance(prey, grip, left, odds);
      left -= struggle.usedMs;
      ms += struggle.usedMs;
      if (event === STRUGGLE_KILLED) return { end: 'killed', lost, ms, victims };
      if (event === STRUGGLE_FREE) return { end: 'free', lost, ms, victims };
      if (event === STRUGGLE_HURT) {
        victims.push(struggle.victim(prey, grip));
        grip--;
        lost++;
      }
    }
  }
  return { end: 'lost', lost, ms, victims };
}

function many(kind: PreyKind, ants: number, toll = 1) {
  const fights = Array.from({ length: 400 }, (_, seed) => fight(kind, ants, seed, { toll }));
  const killed = fights.filter(({ end }) => end === 'killed').length / fights.length;
  const lost = fights.reduce((sum, { lost: n }) => sum + n, 0) / fights.length;
  return { killed, lost };
}

describe('Struggle', () => {
  it('lets the prey go more seldom with the locked grip (M5-04b)', () => {
    const free = (slip: number) =>
      Array.from({ length: 200 }, (_, seed) =>
        fight('beetle', 7, seed, { odds: { kill: 1, loss: 1, slip } }),
      ).filter(({ end }) => end === 'free').length;
    expect(free(0.4)).toBeLessThan(free(1));
  });

  it('ends sooner with the leg hold, and hurts fewer with formic acid (M5-04)', () => {
    const plain = Array.from({ length: 200 }, (_, seed) => fight('beetle', 9, seed));
    const held = Array.from({ length: 200 }, (_, seed) =>
      fight('beetle', 9, seed, { odds: { kill: 1.4, loss: 1, slip: 1 } }),
    );
    const sprayed = Array.from({ length: 200 }, (_, seed) =>
      fight('beetle', 9, seed, { odds: { kill: 1, loss: 0.5, slip: 1 } }),
    );
    const mean = (fights: { ms: number; lost: number }[], key: 'ms' | 'lost') =>
      fights.reduce((sum, f) => sum + f[key], 0) / fights.length;
    expect(mean(held, 'ms')).toBeLessThan(mean(plain, 'ms'));
    expect(mean(sprayed, 'lost')).toBeLessThan(mean(plain, 'lost'));
  });

  it('ends the same whatever the step is', () => {
    for (const kind of PREY_KINDS) {
      for (let seed = 0; seed < 12; seed++) {
        const fine = fight(kind, 9, seed, { stepMs: 20 });
        const coarse = fight(kind, 9, seed, { stepMs: 5_000 });
        expect(coarse).toMatchObject({ end: fine.end, lost: fine.lost, victims: fine.victims });
        expect(coarse.ms).toBeCloseTo(fine.ms, 3);
      }
    }
  });

  it.each(INSECTS)('the more ants hold a %s, the surer its end and the fewer are lost', (kind) => {
    const { need } = HUNT_BALANCE.kinds[kind];
    const few = many(kind, Math.round(need * 0.5));
    const enough = many(kind, need);
    const plenty = many(kind, Math.round(need * 1.5));
    expect(few.killed).toBeLessThan(0.3);
    expect(enough.killed).toBeGreaterThan(0.5);
    expect(plenty.killed).toBeGreaterThan(0.97);
    expect(few.lost).toBeGreaterThan(enough.lost);
    expect(enough.lost).toBeGreaterThan(plenty.lost);
    // A well sized squad loses an ant at most now and then.
    expect(plenty.lost).toBeLessThan(0.7);
  });

  it('a spider runs from a big squad, is rarely killed, and shrugs a small one off (MS-11)', () => {
    const small = many('spider', 5);
    const big = many('spider', 30);
    const huge = many('spider', 55);
    expect(small.killed).toBe(0);
    expect(small.lost).toBeGreaterThan(2);
    expect(big.killed).toBeLessThan(0.2);
    expect(big.lost).toBeLessThan(1);
    expect(huge.killed).toBeGreaterThan(big.killed);
    expect(huge.killed).toBeLessThan(0.5);
    expect(big.lost).toBeLessThan(small.lost);
  });

  it('eight ants are enough to scare a spider off, five never are (MS-10)', () => {
    const scared = (ants: number) => {
      const fights = Array.from({ length: 400 }, (_, seed) => fight('spider', ants, seed));
      return fights.filter(({ end }) => end === 'free').length / fights.length;
    };
    expect(scared(5)).toBe(0);
    expect(scared(8)).toBeGreaterThan(0.8);
    expect(scared(16)).toBeGreaterThan(0.97);
  });

  it('costs about twice as much in the realistic mode', () => {
    const normal = many('beetle', 17);
    const realistic = many('beetle', 17, 2);
    expect(realistic.lost / normal.lost).toBeGreaterThan(1.6);
    expect(realistic.lost / normal.lost).toBeLessThan(2.6);
    expect(realistic.killed).toBeGreaterThan(0.9);
  });

  it('lets an insect nobody holds get its strength back', () => {
    const struggle = new Struggle(1, HUNT_BALANCE);
    const prey = insect('nymph');
    prey.vigour = 0.5;
    struggle.recover(prey, HUNT_BALANCE.recoverMs / 4);
    expect(prey.vigour).toBeCloseTo(0.75, 9);
    struggle.recover(prey, HUNT_BALANCE.recoverMs);
    expect(prey.vigour).toBe(1);
  });
});

describe('huntOdds', () => {
  it('speaks of driving the spider off, not of killing it (MS-11)', () => {
    expect(huntOdds('spider', 7, HUNT_BALANCE)).toBe('few');
    expect(huntOdds('spider', 8, HUNT_BALANCE)).toBe('risky');
    expect(huntOdds('spider', 12, HUNT_BALANCE)).toBe('good');
    expect(huntOdds('spider', 16, HUNT_BALANCE)).toBe('sure');
  });

  it('goes through its words as the squad grows, and keeps what it says', () => {
    for (const kind of INSECTS) {
      const words = Array.from({ length: 40 }, (_, k) => huntOdds(kind, k + 1, HUNT_BALANCE));
      expect([...new Set(words)]).toEqual([...HUNT_ODDS]);
      const first = (word: string) => words.indexOf(word as never) + 1;
      expect(many(kind, first('sure')).killed).toBeGreaterThan(0.95);
      expect(many(kind, first('risky') - 1).killed).toBeLessThan(0.35);
    }
  });
});
