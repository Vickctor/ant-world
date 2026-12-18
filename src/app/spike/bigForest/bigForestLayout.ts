import { SeededRng } from '@domain/core/SeededRng';
import type {
  ForestBush,
  ForestLog,
  ForestSapling,
  ForestSpot,
  ForestTrunk,
} from '@domain/world/ForestLayout';

/** The big forest's side (M7-02b, ADR-0090): 20 × 20 m. */
export const BIG_FOREST_HALF_MM = 10_000;

/** Things per square metre beyond the 2 × 2 m forest: its density, with big trees added. */
const PER_M2 = {
  trees: 0.12,
  saplings: 3,
  logs: 1.2,
  bushes: 4,
  stones: 4,
  undergrowth: 29,
} as const;
const LAYOUT_SEED = 0x20f0e5;

/** What stands beyond the fine 2 × 2 m forest, in the measurement scene's 20 × 20 m. */
export interface BigForestLayout {
  readonly halfMm: number;
  readonly innerHalfMm: number;
  readonly trees: readonly ForestTrunk[];
  readonly saplings: readonly ForestSapling[];
  readonly logs: readonly ForestLog[];
  readonly bushes: readonly ForestBush[];
  readonly stones: readonly ForestSpot[];
  /** Mushrooms, ferns, moss and flowers: drawn only where the colony is now. */
  readonly undergrowth: number;
}

/**
 * The 20 × 20 m forest of the measurement scene (M7-02b): its things scattered at random from
 * a fixed seed beyond the fine forest (`innerHalfMm`), overlaps allowed. A stand-in for the
 * real layout of M7-02c, as dense as the 2 × 2 m forest.
 */
export function layoutBigForest(innerHalfMm: number): BigForestLayout {
  const rng = new SeededRng(LAYOUT_SEED);
  const half = BIG_FOREST_HALF_MM;
  const area = (4 * half * half - 4 * innerHalfMm * innerHalfMm) / 1e6;
  const spots = (perM2: number): ForestSpot[] => {
    const out: ForestSpot[] = [];
    const count = Math.round(perM2 * area);
    while (out.length < count) {
      const x = (rng.float() * 2 - 1) * half;
      const z = (rng.float() * 2 - 1) * half;
      if (Math.max(Math.abs(x), Math.abs(z)) < innerHalfMm + 60) continue;
      out.push({ x, z, radiusMm: 0, seed: rng.int(0x7fffffff) });
    }
    return out;
  };
  return {
    halfMm: half,
    innerHalfMm,
    trees: spots(PER_M2.trees).map((s) => ({
      ...s,
      radiusMm: 60 + rng.float() * 90,
      species: rng.float() < 0.7 ? ('pine' as const) : ('oak' as const),
    })),
    saplings: spots(PER_M2.saplings).map((s) => ({
      ...s,
      heightMm: 180 + rng.float() * 260,
      species: rng.float() < 0.6 ? ('pine' as const) : ('oak' as const),
    })),
    logs: spots(PER_M2.logs).map((s) => ({
      ...s,
      yaw: rng.float() * Math.PI,
      lengthMm: 220 + rng.float() * 260,
      thickMm: 22 + rng.float() * 22,
    })),
    bushes: spots(PER_M2.bushes).map((s) => ({
      ...s,
      radiusMm: 30 + rng.float() * 35,
      species: rng.float() < 0.5 ? ('raspberry' as const) : ('hazel' as const),
    })),
    stones: spots(PER_M2.stones).map((s) => ({ ...s, radiusMm: 8 + rng.float() * 22 })),
    undergrowth: Math.round(PER_M2.undergrowth * area),
  };
}
