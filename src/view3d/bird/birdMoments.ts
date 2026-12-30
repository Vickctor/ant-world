import type { BirdVisit } from '@domain/bird/BirdVisit';

/** What of a visit is heard or stirs the litter: at `ms` of it, at (x, z). */
export interface BirdMoment {
  readonly kind: 'wings' | 'land' | 'peck' | 'song';
  readonly ms: number;
  readonly x: number;
  readonly z: number;
}

/** The shares of an act's time at which it happens, as `BirdMoves` shows it. */
export const HITS = { first: 0.2, second: 0.42 } as const;
const BRAKES = 0.78;
const LANDS = 0.96;
const JUMPS = 0.1;

/** The moments of a visit, in order. */
export function birdMoments({ acts }: BirdVisit): readonly BirdMoment[] {
  const out: BirdMoment[] = [];
  for (const act of acts) {
    const { deed, startMs, endMs, x, z, toX, toZ } = act;
    const at = (share: number) => startMs + (endMs - startMs) * share;
    if (deed === 'arrive') {
      out.push({ kind: 'wings', ms: at(BRAKES), x, z }, { kind: 'land', ms: at(LANDS), x, z });
    } else if (deed === 'peck') {
      out.push({ kind: 'peck', ms: at(HITS.first), x: toX, z: toZ });
      out.push({ kind: 'peck', ms: at(HITS.second), x: toX, z: toZ });
    } else if (deed === 'sing') {
      out.push({ kind: 'song', ms: startMs, x, z });
    } else if (deed === 'leave') {
      out.push({ kind: 'land', ms: at(JUMPS), x, z }, { kind: 'wings', ms: at(JUMPS), x, z });
    }
  }
  return out;
}
