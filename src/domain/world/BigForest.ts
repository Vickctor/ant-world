import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import type { ForestBush, ForestLog, ForestSapling, ForestSpot } from './ForestLayout';
import {
  type BigTreeSpecies,
  bigTreeSpecies,
  bushSpecies,
  saplingSpecies,
  type UnderstoreyBlueprint,
} from './forestSpecies';

/** One wave of the rolling ground: a sine along `angle` (radians from +x). */
export interface ReliefWave {
  readonly amplitudeMm: number;
  readonly wavelengthMm: number;
  readonly angle: number;
  readonly phase: number;
}

/** The 20 m forest's shape (content/blueprints/bigForest.ts). */
export interface BigForestBlueprint {
  readonly sizeMm: number;
  /** The fine 2 m forest in its middle. */
  readonly innerMm: number;
  readonly regionMm: number;
  readonly coarseCellMm: number;
  readonly layoutSeed: number;
  readonly perM2: {
    readonly trees: number;
    readonly saplings: number;
    readonly logs: number;
    readonly bushes: number;
    readonly stones: number;
  };
  /** How many of each big tree, against the others (M7-03a). */
  readonly treeSpecies: Readonly<Record<BigTreeSpecies, number>>;
  /** The same for the bushes and young trees (M7-03b). */
  readonly understorey: UnderstoreyBlueprint;
  readonly relief: { readonly rampMm: number; readonly waves: readonly ReliefWave[] };
}

/** A big tree beyond the fine forest. */
export interface BigTree extends ForestSpot {
  readonly species: BigTreeSpecies;
}

/** What stands beyond the fine forest, scattered from the blueprint's seed. */
export interface BigForestLayout {
  readonly trees: readonly BigTree[];
  readonly saplings: readonly ForestSapling[];
  readonly logs: readonly ForestLog[];
  readonly bushes: readonly ForestBush[];
  readonly stones: readonly ForestSpot[];
}

/** Things keep this far from the fine forest's edge (mm), so none reaches into it. */
const EDGE_GAP_MM = 60;

/**
 * The 20 × 20 m forest round the fine 2 m one (M7-02c, ADR-0090): its ground's relief and
 * what stands on it, the same in every game. The fine forest in the middle stays as it is;
 * this is what lies beyond it.
 */
export class BigForest {
  readonly blueprint: BigForestBlueprint;
  readonly halfMm: number;
  readonly innerHalfMm: number;
  readonly layout: BigForestLayout;
  /** The relief's waves with their directions worked out: `heightAt` runs for every step. */
  readonly #waves: readonly (ReliefWave & { readonly cos: number; readonly sin: number })[];

  constructor(blueprint: BigForestBlueprint) {
    this.blueprint = blueprint;
    this.halfMm = blueprint.sizeMm / 2;
    this.innerHalfMm = blueprint.innerMm / 2;
    this.#waves = blueprint.relief.waves.map((wave) => ({
      ...wave,
      cos: Math.cos(wave.angle),
      sin: Math.sin(wave.angle),
    }));
    this.layout = layOut(blueprint, this.halfMm, this.innerHalfMm);
  }

  /** Whether (x, z) lies beyond the fine forest, inside the big one. */
  isOuter(x: number, z: number): boolean {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    return edge >= this.innerHalfMm && edge <= this.halfMm;
  }

  /** The ground's height at (x, z): flat at the fine forest's edge, rolling beyond it. */
  heightAt(x: number, z: number): number {
    const { rampMm } = this.blueprint.relief;
    const out = Math.max(Math.abs(x), Math.abs(z)) - this.innerHalfMm;
    if (out <= 0) return 0;
    const t = Math.min(1, out / rampMm);
    const ramp = t * t * (3 - 2 * t);
    let height = 0;
    for (const w of this.#waves) {
      const along = x * w.cos + z * w.sin;
      height += w.amplitudeMm * Math.sin((2 * Math.PI * along) / w.wavelengthMm + w.phase);
    }
    return height * ramp;
  }
}

function layOut(blueprint: BigForestBlueprint, half: number, inner: number): BigForestLayout {
  const rng = new SeededRng(blueprint.layoutSeed);
  const area = (4 * half * half - 4 * inner * inner) / 1e6;
  const spots = (perM2: number) => scatter(rng, Math.round(perM2 * area), half, inner);
  const { perM2 } = blueprint;
  return {
    trees: spots(perM2.trees).map((s) => {
      const radiusMm = 60 + rng.float() * 90;
      // The species' old draw: kept, so everything after it stands where it stood (M7-03a).
      rng.float();
      return { ...s, radiusMm, species: bigTreeSpecies(s.seed, blueprint.treeSpecies) };
    }),
    saplings: spots(perM2.saplings).map((s) => {
      const heightMm = 180 + rng.float() * 260;
      rng.float(); // The species' old draw here too, and at the bushes (M7-03b).
      return { ...s, heightMm, species: saplingSpecies(s.seed, blueprint.understorey) };
    }),
    logs: spots(perM2.logs).map((s) => ({
      ...s,
      yaw: rng.float() * Math.PI,
      lengthMm: 220 + rng.float() * 260,
      thickMm: 22 + rng.float() * 22,
    })),
    bushes: spots(perM2.bushes).map((s) => {
      const radiusMm = 30 + rng.float() * 35;
      rng.float();
      return { ...s, radiusMm, species: bushSpecies(s.seed, blueprint.understorey) };
    }),
    stones: spots(perM2.stones).map((s) => ({ ...s, radiusMm: 8 + rng.float() * 22 })),
  };
}

/** `count` spots at random beyond the fine forest, overlaps allowed. */
function scatter(rng: Rng, count: number, half: number, inner: number): ForestSpot[] {
  const out: ForestSpot[] = [];
  while (out.length < count) {
    const x = (rng.float() * 2 - 1) * half;
    const z = (rng.float() * 2 - 1) * half;
    if (Math.max(Math.abs(x), Math.abs(z)) < inner + EDGE_GAP_MM) continue;
    out.push({ x, z, radiusMm: 0, seed: rng.int(0x7fffffff) });
  }
  return out;
}
