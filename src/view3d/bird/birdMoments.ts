import type { BirdVisit } from '@domain/bird/BirdVisit';

/** What of a visit is heard or stirs the litter: at `ms` of it, at (x, z). */
export interface BirdMoment {
  readonly kind: 'wings' | 'land' | 'peck' | 'song';
  readonly ms: number;
  readonly x: number;
  readonly z: number;
  /** Which deed of the visit it belongs to. */
  readonly act: number;
}

/** The shares of an act's time at which it happens, as `BirdMoves` shows it. */
export const HITS = { first: 0.2, second: 0.42 } as const;
const BRAKES = 0.78;
const LANDS = 0.96;
const JUMPS = 0.1;

/** The moments of a visit, in order. */
export function birdMoments({ acts }: BirdVisit): readonly BirdMoment[] {
  const out: BirdMoment[] = [];
  for (const [act, { deed, startMs, endMs, x, z, toX, toZ }] of acts.entries()) {
    const at = (share: number) => startMs + (endMs - startMs) * share;
    if (deed === 'arrive') {
      out.push(
        { kind: 'wings', ms: at(BRAKES), x, z, act },
        { kind: 'land', ms: at(LANDS), x, z, act },
      );
    } else if (deed === 'peck') {
      out.push({ kind: 'peck', ms: at(HITS.first), x: toX, z: toZ, act });
      out.push({ kind: 'peck', ms: at(HITS.second), x: toX, z: toZ, act });
    } else if (deed === 'sing') {
      out.push({ kind: 'song', ms: startMs, x, z, act });
    } else if (deed === 'leave') {
      out.push(
        { kind: 'land', ms: at(JUMPS), x, z, act },
        { kind: 'wings', ms: at(JUMPS), x, z, act },
      );
    }
  }
  return out;
}
