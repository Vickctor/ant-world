import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import {
  type ForestBush,
  type ForestLayout,
  type ForestSapling,
  saplingTrunkMm,
} from '@domain/world/ForestLayout';
import type { BushSpecies, SaplingSpecies } from '@domain/world/forestSpecies';
import type { PropGround } from '../../scene/forest/groundProps';
import type { PropMeshBuilder, Rgb } from './propMesh';
import { addBall, addTube } from './propShapes';

const YOUNG_BARK: Rgb = [0.5, 0.3, 0.17];
const LEAVES: readonly Rgb[] = [
  [0.24, 0.56, 0.16],
  [0.33, 0.64, 0.18],
  [0.2, 0.46, 0.14],
  [0.42, 0.68, 0.2],
];

/**
 * How each species looks (M5-02f, ADR-0093): its greens, how tall and how wide its clumps.
 * A pine's crown is dark and narrow; brambles sprawl low, hazel and blackthorn stand taller.
 */
interface Look {
  readonly greens: readonly Rgb[];
  readonly tall: number;
  readonly wide: number;
}
const SAPLING_LOOK: Readonly<Record<SaplingSpecies, Look>> = {
  pine: {
    greens: [
      [0.13, 0.32, 0.17],
      [0.16, 0.36, 0.2],
    ],
    tall: 1.5,
    wide: 0.7,
  },
  oak: { greens: LEAVES, tall: 1, wide: 1.1 },
  apple: {
    greens: [
      [0.36, 0.6, 0.22],
      [0.42, 0.64, 0.24],
    ],
    tall: 0.9,
    wide: 1.05,
  },
  pear: {
    greens: [
      [0.3, 0.5, 0.24],
      [0.35, 0.54, 0.27],
    ],
    tall: 1.25,
    wide: 0.85,
  },
};
const BUSH_LOOK: Readonly<Record<BushSpecies, Look>> = {
  raspberry: {
    greens: [
      [0.36, 0.6, 0.24],
      [0.42, 0.64, 0.28],
    ],
    tall: 1.1,
    wide: 0.9,
  },
  blackberry: {
    greens: [
      [0.16, 0.36, 0.14],
      [0.2, 0.4, 0.16],
    ],
    tall: 0.7,
    wide: 1.2,
  },
  bilberry: {
    greens: [
      [0.3, 0.58, 0.16],
      [0.36, 0.62, 0.18],
    ],
    tall: 0.45,
    wide: 1,
  },
  hazel: {
    greens: [
      [0.4, 0.62, 0.22],
      [0.46, 0.66, 0.26],
    ],
    tall: 1.5,
    wide: 1,
  },
  sloe: {
    greens: [
      [0.18, 0.34, 0.16],
      [0.22, 0.38, 0.18],
    ],
    tall: 1.2,
    wide: 0.9,
  },
};

/**
 * The measurement scene's young trees and bushes (M7-01, `?spike=garden`): the stand-ins the game
 * drew before the models of M7-03b, kept so its numbers stay comparable.
 */
export function drawStandInPlants(
  mesh: PropMeshBuilder,
  ground: PropGround,
  { saplings, bushes }: Pick<ForestLayout, 'saplings' | 'bushes'>,
): void {
  for (const sapling of saplings) addSapling(mesh, ground, sapling, new SeededRng(sapling.seed));
  for (const bush of bushes) addBush(mesh, ground, bush, new SeededRng(bush.seed));
}

/** A young tree, leaning a little, its crown a few faceted clumps. */
function addSapling(
  mesh: PropMeshBuilder,
  ground: PropGround,
  sapling: ForestSapling,
  rng: Rng,
): void {
  const { x, z } = sapling;
  const height = sapling.heightMm;
  const radius = saplingTrunkMm(height);
  const lean = rng.float() * Math.PI * 2;
  const tilt = height * (0.05 + rng.float() * 0.08);
  const base = ground.heightAt(x, z) - 2;
  const at = (t: number, out: number[]) => {
    out[0] = x + Math.cos(lean) * tilt * t * t;
    out[1] = base + height * t;
    out[2] = z + Math.sin(lean) * tilt * t * t;
  };
  addTube(mesh, at, (t) => radius * (1.2 - 0.6 * t), YOUNG_BARK, 4);
  const top = [x + Math.cos(lean) * tilt, base + height, z + Math.sin(lean) * tilt];
  const crown = height * (0.22 + rng.float() * 0.08);
  const look = SAPLING_LOOK[sapling.species];
  const clumps = 3 + Math.floor(rng.float() * 3);
  for (let i = 0; i < clumps; i++) {
    const angle = (i / clumps) * Math.PI * 2 + rng.float();
    const out = i === 0 ? 0 : crown * 0.55 * look.wide;
    const size = crown * (i === 0 ? 1 : 0.65 + rng.float() * 0.25);
    const centre = [
      (top[0] ?? 0) + Math.cos(angle) * out,
      (top[1] ?? 0) - (i === 0 ? -crown * 0.2 : crown * 0.25 * look.tall),
      (top[2] ?? 0) + Math.sin(angle) * out,
    ];
    const radii = [size * look.wide, size * 0.85 * look.tall, size * look.wide];
    addBall(mesh, centre, radii, pick(look.greens, rng));
  }
}

/** A bush of a few leafy clumps, shaped and coloured by its species (M5-02f). */
function addBush(mesh: PropMeshBuilder, ground: PropGround, bush: ForestBush, rng: Rng): void {
  const { x, z, radiusMm: radius } = bush;
  const look = BUSH_LOOK[bush.species];
  const clumps = 3 + Math.floor(rng.float() * 3);
  for (let i = 0; i < clumps; i++) {
    const angle = rng.float() * Math.PI * 2;
    const cx = x + Math.cos(angle) * radius * 0.45 * look.wide;
    const cz = z + Math.sin(angle) * radius * 0.45 * look.wide;
    const size = radius * (0.5 + rng.float() * 0.25);
    const tall = size * 0.8 * look.tall;
    addBall(
      mesh,
      [cx, ground.heightAt(cx, cz) + tall * 0.7, cz],
      [size * look.wide, tall, size * look.wide],
      pick(look.greens, rng),
    );
  }
}

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng.float() * items.length)] ?? (items[0] as T);
}
