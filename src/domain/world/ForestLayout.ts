import { mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import {
  type BushSpecies,
  bushSpecies,
  type ClumpSpecies,
  clumpSpecies,
  type ForestSpeciesBlueprint,
  type SaplingSpecies,
  saplingSpecies,
  type TrunkSpecies,
} from './forestSpecies';
import type { ClearingPlants, ForestBlueprint, OutlineWave } from './GardenBlueprint';
import type { GroundObstacle } from './SurfaceNav';

/** A thing of the forest: where it stands, how far it reaches, and a seed for its shape. */
export interface ForestSpot {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly seed: number;
}

/** A young tree: its trunk's radius follows from its height (`saplingTrunkMm`). */
export interface ForestSapling extends ForestSpot {
  readonly heightMm: number;
  readonly species: SaplingSpecies;
  /** In the clearing's sun (M5-02f): bears more. */
  readonly sunny?: boolean;
}

/** A big trunk, a bush, a clump of the undergrowth: what kind it is (M5-02f, ADR-0093). */
export interface ForestTrunk extends ForestSpot {
  readonly species: TrunkSpecies;
}
export interface ForestBush extends ForestSpot {
  readonly species: BushSpecies;
  readonly sunny?: boolean;
}
export interface ForestClump extends ForestSpot {
  readonly species: ClumpSpecies;
  readonly sunny?: boolean;
}

/** A fallen log lying along `yaw`; ants walk round the circles along it. */
export interface ForestLog extends ForestSpot {
  readonly yaw: number;
  readonly lengthMm: number;
  readonly thickMm: number;
}

/** Everything in the forest round the clearing (M7-02, ADR-0088). */
export interface ForestLayout {
  readonly trunks: readonly ForestTrunk[];
  readonly saplings: readonly ForestSapling[];
  readonly logs: readonly ForestLog[];
  readonly bushes: readonly ForestBush[];
  readonly stones: readonly ForestSpot[];
  readonly flowerClumps: readonly ForestClump[];
  readonly mushrooms: readonly ForestSpot[];
  readonly ferns: readonly ForestSpot[];
  readonly moss: readonly ForestSpot[];
  /** What the ants walk round: trunks, saplings, logs, bushes and stones. */
  readonly obstacles: readonly GroundObstacle[];
}

/** The room a young tree and a clump take, as the random ones' (mm). */
const SAPLING_ROOM_MM = 70;
const CLUMP_ROOM_MM = 25;
/** Tries for a free spot before a thing is left out. */
const SPOT_TRIES = 40;
/** Things keep this far inside the ground's edge. */
const EDGE_SHARE = 0.96;

/** A sapling's trunk radius (mm) from its height. */
export function saplingTrunkMm(heightMm: number): number {
  return 4 + heightMm * 0.018;
}

/** How far (mm) a point lies beyond a wavy outline round (cx, cz); negative inside. */
export function beyondOutline(
  x: number,
  z: number,
  centre: { readonly x: number; readonly z: number },
  radiusMm: number,
  waves: readonly OutlineWave[],
): number {
  const dx = x - centre.x;
  const dz = z - centre.z;
  const angle = Math.atan2(dz, dx);
  let edge = 1;
  for (const [k, amplitude, phase] of waves) edge += amplitude * Math.sin(k * angle + phase);
  return Math.hypot(dx, dz) - radiusMm * edge;
}

/** How far (mm) a point lies beyond the clearing's wavy edge; negative inside it. */
export function beyondClearing(forest: ForestBlueprint, x: number, z: number): number {
  return beyondOutline(x, z, ORIGIN, forest.clearing.radiusMm, forest.clearing.waves);
}

/**
 * Which side of the clearing's edge a point is on, where that is clear without following the
 * waves: 1 at least `marginMm` beyond it, −1 inside it, 0 too near to tell. Most of the ground
 * is far from the edge, and this is many times quicker.
 */
export function clearingSide(
  forest: ForestBlueprint,
  x: number,
  z: number,
  marginMm = 0,
): -1 | 0 | 1 {
  const { radiusMm, waves } = forest.clearing;
  let most = SIDE_SLACK;
  for (const wave of waves) most += Math.abs(wave[1]);
  const out = Math.sqrt(x * x + z * z);
  if (out > radiusMm * (1 + most) + marginMm) return 1;
  return out < radiusMm * (1 - most) ? -1 : 0;
}

/** Leaves room for rounding, as a share of the radius. */
const SIDE_SLACK = 1e-6;
const ORIGIN = { x: 0, z: 0 } as const;
/** Without species in the blueprint: every bush a raspberry, every tree a pine, no strawberries. */
const PLAIN: ForestSpeciesBlueprint = {
  bushes: { raspberry: 1, blackberry: 0, bilberry: 0, hazel: 0, sloe: 0 },
  saplings: { pine: 1, oak: 0, apple: 0, pear: 0 },
  strawberryShare: 0,
};

/**
 * Lays the forest out (M7-02, ADR-0088): the hand-placed trunks, then saplings, logs,
 * bushes, stones and the undergrowth at random free spots beyond the clearing, all drawn
 * from the blueprint's seed, so every game has the same forest. `taken` is what already
 * stands on the ground (the patch's stones and plants, the entrance).
 */
export function layoutForest(
  forest: ForestBlueprint,
  halfMm: number,
  taken: readonly GroundObstacle[],
): ForestLayout {
  const rng = new SeededRng(forest.layoutSeed);
  const placer = new SpotPlacer(forest, halfMm, taken, rng);
  const area = (4 * halfMm * halfMm - Math.PI * forest.clearing.radiusMm ** 2) / 1e6;
  const count = (perM2: number) => Math.round(perM2 * area);
  const obstacles: GroundObstacle[] = [];
  const kinds = forest.species ?? PLAIN;
  // A smaller ground (the measurement scene) leaves out the trunks beyond its edge.
  const inside = forest.trunks.filter(
    (t) => Math.max(Math.abs(t.x), Math.abs(t.z)) + t.radiusMm <= halfMm,
  );
  const trunks = inside.map((t) => {
    obstacles.push({ x: t.x, z: t.z, radius: t.radiusMm + 10 });
    placer.take(t.x, t.z, t.radiusMm * 2.2);
    const species = t.species ?? 'pine';
    return { x: t.x, z: t.z, radiusMm: t.radiusMm, seed: rng.int(0x7fffffff), species };
  });
  const saplings = placer.many(count(forest.perM2.saplings), 70, (spot) => {
    const heightMm = 180 + rng.float() * 260;
    obstacles.push({ x: spot.x, z: spot.z, radius: saplingTrunkMm(heightMm) + 3 });
    return { ...spot, heightMm, species: saplingSpecies(spot.seed, kinds) };
  });
  const logs = placer.many(count(forest.perM2.logs), 60, (spot) => {
    const log = { ...spot, yaw: rng.float() * Math.PI, lengthMm: 220 + rng.float() * 260 };
    const full = { ...log, thickMm: 22 + rng.float() * 22 };
    for (const c of logCircles(full, halfMm)) {
      obstacles.push(c);
      placer.take(c.x, c.z, c.radius + 20);
    }
    return full;
  });
  const bushes = placer.many(count(forest.perM2.bushes), 55, (spot) => {
    const radiusMm = 30 + rng.float() * 35;
    obstacles.push({ x: spot.x, z: spot.z, radius: radiusMm * 0.8 });
    return { ...spot, radiusMm, species: bushSpecies(spot.seed, kinds) };
  });
  const stones = placer.many(count(forest.perM2.stones), 25, (spot) => {
    const radiusMm = 8 + rng.float() * 22;
    obstacles.push({ x: spot.x, z: spot.z, radius: radiusMm + 3 });
    return { ...spot, radiusMm };
  });
  const flowerClumps = placer.many(count(forest.perM2.flowerClumps), 25, (s) => ({
    ...s,
    species: clumpSpecies(s.seed, kinds),
  }));
  const mushrooms = placer.many(count(forest.perM2.mushrooms), 15, (s) => s);
  const ferns = placer.many(count(forest.perM2.ferns), 60, (s) => s);
  const moss = placer.many(count(forest.perM2.moss), 30, (s) => s);
  const sun = sunnyThings(forest.clearingPlants, obstacles);
  const low = { stones, mushrooms, ferns, moss, flowerClumps: [...flowerClumps, ...sun.clumps] };
  return {
    trunks,
    saplings: [...saplings, ...sun.saplings],
    logs,
    bushes: [...bushes, ...sun.bushes],
    ...low,
    obstacles,
  };
}

/**
 * The clearing's fruiting plants (M5-02f, ADR-0093), after the forest's, so they move nothing
 * in it: each with a seed from its place, marked sunny.
 */
function sunnyThings(
  plants: ClearingPlants | undefined,
  obstacles: GroundObstacle[],
): { bushes: ForestBush[]; saplings: ForestSapling[]; clumps: ForestClump[] } {
  if (!plants) return { bushes: [], saplings: [], clumps: [] };
  const bushes = plants.bushes.map((b) => {
    obstacles.push({ x: b.x, z: b.z, radius: b.radiusMm * 0.8 });
    return { ...b, seed: seedAt(b.x, b.z), sunny: true };
  });
  const saplings = plants.saplings.map((s) => {
    obstacles.push({ x: s.x, z: s.z, radius: saplingTrunkMm(s.heightMm) + 3 });
    return { ...s, radiusMm: SAPLING_ROOM_MM, seed: seedAt(s.x, s.z), sunny: true };
  });
  const clumps = plants.strawberries.map((c) => ({
    ...c,
    radiusMm: CLUMP_ROOM_MM,
    seed: seedAt(c.x, c.z),
    species: 'strawberry' as const,
    sunny: true,
  }));
  return { bushes, saplings, clumps };
}

/** A seed from a hand-placed thing's place. */
function seedAt(x: number, z: number): number {
  return mix32((Math.round(x) * 73_856_093) ^ (Math.round(z) * 19_349_663)) & 0x7fffffff;
}

/** The circles along a log that the ants walk round; none beyond the ground's edge. */
export function logCircles(log: ForestLog, halfMm: number): GroundObstacle[] {
  const circles: GroundObstacle[] = [];
  const steps = Math.ceil(log.lengthMm / log.thickMm);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps - 0.5;
    const x = log.x + Math.cos(log.yaw) * log.lengthMm * t;
    const z = log.z + Math.sin(log.yaw) * log.lengthMm * t;
    if (Math.max(Math.abs(x), Math.abs(z)) <= halfMm) {
      circles.push({ x, z, radius: log.thickMm + 3 });
    }
  }
  return circles;
}

/** Finds free spots in the forest, off the clearing and clear of what was placed. */
class SpotPlacer {
  readonly #forest: ForestBlueprint;
  readonly #extent: number;
  readonly #taken: GroundObstacle[];
  readonly #rng: Rng;

  constructor(forest: ForestBlueprint, halfMm: number, taken: readonly GroundObstacle[], rng: Rng) {
    this.#forest = forest;
    this.#extent = halfMm * EDGE_SHARE;
    this.#taken = [...taken];
    this.#rng = rng;
  }

  take(x: number, z: number, radius: number): void {
    this.#taken.push({ x, z, radius });
  }

  /** Up to `count` things of `radius`, each made by `make` at a free spot. */
  many<T>(count: number, radius: number, make: (spot: ForestSpot) => T): T[] {
    const made: T[] = [];
    for (let i = 0; i < count; i++) {
      const spot = this.#spot(radius);
      if (!spot) continue;
      made.push(make({ ...spot, radiusMm: radius, seed: this.#rng.int(0x7fffffff) }));
      this.take(spot.x, spot.z, radius);
    }
    return made;
  }

  #spot(radius: number): { x: number; z: number } | null {
    const rng = this.#rng;
    for (let attempt = 0; attempt < SPOT_TRIES; attempt++) {
      const x = (rng.float() * 2 - 1) * this.#extent;
      const z = (rng.float() * 2 - 1) * this.#extent;
      if (beyondClearing(this.#forest, x, z) <= radius) continue;
      if (this.#taken.every((c) => Math.hypot(x - c.x, z - c.z) > c.radius + radius)) {
        return { x, z };
      }
    }
    return null;
  }
}
