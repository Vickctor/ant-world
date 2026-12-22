import { GrainMaterial } from '../gfx/realistic/GrainMaterial';
import { ScannedGardenMaterial, ScannedNestMaterial } from '../gfx/realistic/ScannedGroundMaterial';
import type { ScanTextures } from '../gfx/realistic/ScanTextures';
import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from '../gfx/three';
import { buildGrain } from '../shapes/grain';
import { randomStream } from '../shapes/noise';
import { onTrail } from './colonyPlan';
import { buildGardenGround, buildNestFace } from './groundMeshes';
import { gardenY, hollow, nestZ, STAGE } from './stage';

/** Places one loose thing; returns its size (mm), or 0 to leave it out. */
type Scatter = (random: () => number, at: Vector3) => number;

const GRAIN_SHAPES = 3;

/** Soil: the garden's floor, the cut face, and the crumbs and pebbles lying on them. */
export class GroundView {
  readonly object = new Group();
  readonly #owned: { dispose(): void }[] = [];

  constructor(scans: ScanTextures, detail: number) {
    const garden = this.#own(new ScannedGardenMaterial(scans.garden, scans.nest));
    const nest = this.#own(new ScannedNestMaterial(scans.nest));
    this.#solid(buildGardenGround(detail), garden, false);
    this.#solid(buildNestFace(detail), nest, true);
    const crumb = this.#own(new GrainMaterial(scans.nest, 'crumb'));
    const pebble = this.#own(new GrainMaterial(scans.garden, 'pebble'));
    this.#grains(crumb, Math.round(5_200 * detail), 1, 1, onMound);
    this.#grains(crumb, Math.round(2_600 * detail), 1, 1, onGarden);
    this.#grains(pebble, 70, 5, 0.1, amongGrass);
    this.#grains(pebble, 38, 5, 0.15, inFace);
  }

  dispose(): void {
    for (const thing of this.#owned) thing.dispose();
  }

  #own<T extends { dispose(): void }>(thing: T): T {
    this.#owned.push(thing);
    return thing;
  }

  #solid(geometry: BufferGeometry, material: Material, casts: boolean): void {
    const mesh = new Mesh(this.#own(geometry), material);
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    this.object.add(mesh);
  }

  #grains(
    material: Material,
    count: number,
    detail: number,
    rough: number,
    scatter: Scatter,
  ): void {
    for (let shape = 0; shape < GRAIN_SHAPES; shape++) {
      const seed = shape * 97 + count;
      const share = Math.ceil(count / GRAIN_SHAPES);
      const mesh = new InstancedMesh(this.#own(buildGrain(seed, detail, rough)), material, share);
      const random = randomStream(seed + 5);
      const at = new Vector3();
      const turn = new Quaternion();
      const matrix = new Matrix4();
      const tint = new Color();
      let placed = 0;
      for (let i = 0; i < share; i++) {
        const size = scatter(random, at);
        if (size <= 0) continue;
        turn.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
        mesh.setMatrixAt(placed, matrix.compose(at, turn, new Vector3().setScalar(size)));
        const light = 0.65 + 0.75 * random();
        mesh.setColorAt(placed, tint.setRGB(light * 1.04, light, light * (0.88 + 0.1 * random())));
        placed++;
      }
      mesh.count = placed;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.object.add(mesh);
      this.#owned.push(mesh);
    }
  }
}

const settle = (at: Vector3, sink: number): void => {
  at.y = gardenY(at.x, at.z) + sink;
};

/** The dug-out crumbs around the entrance. */
const onMound: Scatter = (random, at) => {
  const angle = -Math.PI * random();
  const r = 5 + 34 * random() ** 1.25;
  at.set(Math.cos(angle) * r, 0, Math.sin(angle) * r - 0.4);
  if (hollow(at.x, 0) < 1 && at.z > -8) return 0;
  const wide = 0.35 + 1.5 * random() ** 3;
  const size = onTrail(at.x, at.z) ? wide * 0.32 : wide;
  settle(at, size * 0.18);
  return size;
};

const onGarden: Scatter = (random, at) => {
  at.set((random() * 2 - 1) * 90, 0, -1 - 110 * random() ** 1.4);
  const wide = 0.35 + 2.2 * random() ** 5;
  // The ants keep their trail clear of what they would have to climb.
  const size = onTrail(at.x, at.z) ? Math.min(wide, 0.5) : wide;
  settle(at, size * 0.12);
  return size;
};

const amongGrass: Scatter = (random, at) => {
  at.set((random() * 2 - 1) * 120, 0, -6 - 140 * random() ** 1.2);
  if (Math.hypot(at.x, at.z) < 34 || onTrail(at.x, at.z)) return 0;
  const size = 2 + 7 * random() ** 3;
  settle(at, size * 0.02);
  return size;
};

/** Stones held in the cut face, away from the hollows. */
const inFace: Scatter = (random, at) => {
  at.set((random() * 2 - 1) * 130, -6 - (STAGE.depth - 8) * random(), 0);
  const size = 2 + 6 * random() ** 2.4;
  if (hollow(at.x, at.y) < size * 0.6 + 1) return 0;
  at.z = nestZ(at.x, at.y) - size * 0.14;
  return size;
};
