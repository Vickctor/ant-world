import { ChitinMaterial } from '../gfx/realistic/ChitinMaterial';
import { BladeMaterial, LeafMaterial } from '../gfx/realistic/FoliageMaterial';
import type { ScanTextures } from '../gfx/realistic/ScanTextures';
import {
  Euler,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from '../gfx/three';
import { fbm2, randomStream } from '../shapes/noise';
import { onTrail } from './colonyPlan';
import { buildBlade, buildLeaf, type LeafCut } from './plants';
import { buildRoot } from './roots';
import { gardenY, groundNormal } from './stage';

const BENDS = [0.35, 0.7, 1.1, 1.6] as const;

interface FallenLeaf extends Omit<LeafCut, 'tone' | 'seed'> {
  readonly at: readonly [number, number];
  readonly turn: number;
  readonly lift: number;
  readonly atlas: 'litter' | 'leaves';
}

const oak = (col: number, row: number): LeafCut['box'] => [
  col * 0.25 + 0.005,
  1 - (row + 1) * 0.25 + 0.002,
  0.245,
  0.246,
];
const beech = (col: number, row: number): LeafCut['box'] => [
  [0.02, 0.36, 0.69][col] ?? 0,
  [0.665, 0.335, 0.005][row] ?? 0,
  0.29,
  0.33,
];

/** The leaves lying about, set by hand so they frame the entrance. */
const LEAVES: readonly FallenLeaf[] = [
  { atlas: 'litter', box: oak(0, 1), at: [-58, -34], turn: 0.5, size: 62, curl: 1.0, lift: 2.5 },
  { atlas: 'litter', box: oak(1, 0), at: [66, -66], turn: 2.6, size: 58, curl: 1.3, lift: 3 },
  { atlas: 'litter', box: oak(2, 3), at: [-72, -96], turn: 1.7, size: 54, curl: 1.1, lift: 2.5 },
  { atlas: 'litter', box: oak(3, 1), at: [96, -26], turn: -0.6, size: 56, curl: 0.9, lift: 2 },
  { atlas: 'litter', box: oak(0, 2), at: [-104, -66], turn: 3.4, size: 52, curl: 1.2, lift: 3 },
  { atlas: 'litter', box: oak(3, 3), at: [36, -110], turn: 0.9, size: 60, curl: 1.0, lift: 2.5 },
  { atlas: 'leaves', box: beech(0, 0), at: [-78, -104], turn: 1.1, size: 50, curl: 0.7, lift: 6 },
  { atlas: 'leaves', box: beech(2, 1), at: [84, -92], turn: -0.8, size: 46, curl: 0.8, lift: 6 },
];

/** Grass, fallen leaves, and the roots hanging into the cut face. */
export class PlantsView {
  readonly object = new Group();
  readonly #blades = new BladeMaterial();
  readonly #owned: { dispose(): void }[] = [this.#blades];

  constructor(scans: ScanTextures, blades: number) {
    this.#grass(blades);
    const litter = new LeafMaterial(scans.litter, { shine: 0.35, through: 0.55 });
    const leaves = new LeafMaterial(scans.leaves, { shine: 0.55, through: 1.1 });
    const roots = new ChitinMaterial({ down: 0, glow: 0.1 });
    this.#owned.push(litter, leaves, roots);
    for (const [i, leaf] of LEAVES.entries()) {
      this.#leaf(leaf, i, leaf.atlas === 'litter' ? litter : leaves);
    }
    for (let i = 0; i < 26; i++) {
      const mesh = new Mesh(buildRoot(i), roots);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.#owned.push(mesh.geometry);
      this.object.add(mesh);
    }
  }

  update(timeS: number): void {
    this.#blades.time.value = timeS;
  }

  dispose(): void {
    for (const thing of this.#owned) thing.dispose();
  }

  #leaf(leaf: FallenLeaf, index: number, material: Material): void {
    const random = randomStream(index + 400);
    const geometry = buildLeaf({ ...leaf, tone: 0.8 + 0.35 * random(), seed: index * 7 });
    const mesh = new Mesh(geometry, material);
    const [x, z] = leaf.at;
    mesh.position.set(x, gardenY(x, z) + leaf.lift, z);
    const normal = groundNormal('garden', mesh.position, new Vector3());
    const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), normal);
    const lean = new Euler((random() - 0.5) * 0.35, leaf.turn, (random() - 0.5) * 0.35, 'YXZ');
    mesh.quaternion.copy(tilt).multiply(new Quaternion().setFromEuler(lean));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.#owned.push(geometry);
    this.object.add(mesh);
  }

  #grass(count: number): void {
    BENDS.forEach((bend, shape) => {
      const geometry = buildBlade(bend, 12);
      const share = Math.ceil(count / BENDS.length);
      const mesh = new InstancedMesh(geometry, this.#blades, share);
      const random = randomStream(shape * 53 + 71);
      const matrix = new Matrix4();
      const at = new Vector3();
      const size = new Vector3();
      const turn = new Quaternion();
      const lean = new Euler();
      let placed = 0;
      for (let tries = 0; tries < share * 12 && placed < share; tries++) {
        at.set((random() * 2 - 1) * 165, 0, -4 - 215 * random());
        if (random() > grassiness(at.x, at.z)) continue;
        at.y = gardenY(at.x, at.z) - 0.6;
        const height = 26 + 62 * random() ** 1.3;
        size.set(height * (0.75 + 0.6 * random()), height, height);
        lean.set((random() - 0.5) * 0.5, random() * Math.PI * 2, (random() - 0.5) * 0.4, 'YXZ');
        mesh.setMatrixAt(placed++, matrix.compose(at, turn.setFromEuler(lean), size));
      }
      mesh.count = placed;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.#owned.push(geometry, mesh);
      this.object.add(mesh);
    });
  }
}

/** The chance of grass at a place: none on the mound and the trail, clumps farther out. */
function grassiness(x: number, z: number): number {
  const r = Math.hypot(x, z * 1.1);
  if (r < 46) return 0;
  if (onTrail(x, z)) return 0;
  const clumps = 0.5 + 0.9 * fbm2(x * 0.03, z * 0.03, 2, 61);
  return Math.min(1, Math.max(0, clumps) ** 2 * Math.min(1, (r - 46) / 50) + (z < -140 ? 0.5 : 0));
}
