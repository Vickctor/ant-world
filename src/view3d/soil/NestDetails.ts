import { GrainMaterial } from '../gfx/realistic/GrainMaterial';
import type { ScanMaps } from '../gfx/realistic/ScanMaps';
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from '../gfx/three';
import { buildGrain } from '../shapes/grain';
import { randomStream } from '../shapes/noise';

const ROOTS = 26;
const RINGS = 44;
const SIDES = 6;
/** Paler than the ants, so a root in a tunnel's mouth is never taken for one. */
const ROOT_COLOR = [0.36, 0.25, 0.15] as const;
const PEBBLES = 54;
/** What is this near (mm) to a hollow goes with the soil. */
const CLEAR_MM = 1;

/** The cut face the details lie in (slice mm: x from the left, y up from the bottom). */
export interface CutFace {
  readonly widthMm: number;
  readonly heightMm: number;
  /** The face's z. */
  readonly z: number;
  /** Is there soil right behind the face at (x, y)? */
  readonly solidAt: (x: number, y: number) => boolean;
}

/**
 * Roots and pebbles held in the nest's cut face (MR-02), only for the eye. Where the soil is dug
 * away they go with it: a root ends at the first hollow it meets. `follow` checks that again;
 * it is called when the soil was meshed anew, a few times a minute at most.
 */
export class NestDetails {
  readonly object = new Group();
  readonly #face: CutFace;
  readonly #bark = new MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  readonly #stone: GrainMaterial;
  readonly #roots: Mesh;
  /** The middle of every root's rings: x, y. */
  readonly #middles = new Float32Array(ROOTS * (RINGS + 1) * 2);
  readonly #index: BufferAttribute;
  readonly #pebbles: InstancedMesh;
  /** x, y, size per pebble. */
  readonly #stones = new Float32Array(PEBBLES * 3);

  constructor(face: CutFace, stone: ScanMaps) {
    this.object.name = 'NestDetails';
    this.#face = face;
    this.#bark.color.setRGB(...ROOT_COLOR);
    this.#stone = new GrainMaterial(stone, 'pebble');
    this.#index = new BufferAttribute(new Uint32Array(ROOTS * RINGS * SIDES * 6), 1);
    this.#roots = new Mesh(this.#growRoots(), this.#bark);
    this.#pebbles = new InstancedMesh(buildGrain(11, 2, 0.1), this.#stone, PEBBLES);
    this.#layPebbles();
    for (const mesh of [this.#roots, this.#pebbles]) {
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
    this.follow();
  }

  /** Triangles of the roots still held by soil. */
  get rootTriangles(): number {
    return this.#roots.geometry.drawRange.count / 3;
  }

  get pebbleCount(): number {
    return this.#pebbles.count;
  }

  /** Hides what the digging took. */
  follow(): void {
    this.#followRoots();
    this.#followPebbles();
  }

  dispose(): void {
    this.#roots.geometry.dispose();
    this.#pebbles.geometry.dispose();
    this.#pebbles.dispose();
    this.#bark.dispose();
    this.#stone.dispose();
  }

  #held(x: number, y: number, r: number): boolean {
    const { solidAt } = this.#face;
    return solidAt(x - r, y) && solidAt(x + r, y) && solidAt(x, y - r) && solidAt(x, y + r);
  }

  #followRoots(): void {
    const index = this.#index.array as Uint32Array;
    let n = 0;
    for (let root = 0; root < ROOTS; root++) {
      for (let ring = 0; ring < RINGS; ring++) {
        const m = (root * (RINGS + 1) + ring + 1) * 2;
        if (!this.#held(this.#middles[m] ?? 0, this.#middles[m + 1] ?? 0, CLEAR_MM)) break;
        const base = (root * (RINGS + 1) + ring) * SIDES;
        for (let side = 0; side < SIDES; side++) {
          const [a, b] = [base + side, base + ((side + 1) % SIDES)];
          index[n++] = a;
          index[n++] = b;
          index[n++] = a + SIDES;
          index[n++] = b;
          index[n++] = b + SIDES;
          index[n++] = a + SIDES;
        }
      }
    }
    this.#index.needsUpdate = true;
    this.#roots.geometry.setDrawRange(0, n);
  }

  #followPebbles(): void {
    const matrix = new Matrix4();
    const at = new Vector3();
    const size = new Vector3();
    const turn = new Quaternion();
    const random = randomStream(77);
    let shown = 0;
    for (let k = 0; k < PEBBLES; k++) {
      const x = this.#stones[3 * k] ?? 0;
      const y = this.#stones[3 * k + 1] ?? 0;
      const mm = this.#stones[3 * k + 2] ?? 0;
      turn.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      if (!this.#held(x, y, mm / 2 + CLEAR_MM)) continue;
      at.set(x, y, this.#face.z - mm * 0.14);
      this.#pebbles.setMatrixAt(shown++, matrix.compose(at, turn, size.setScalar(mm)));
    }
    this.#pebbles.count = shown;
    this.#pebbles.instanceMatrix.needsUpdate = true;
  }

  #layPebbles(): void {
    const { widthMm, heightMm } = this.#face;
    const random = randomStream(31);
    for (let k = 0; k < PEBBLES; k++) {
      this.#stones[3 * k] = widthMm * (0.02 + 0.96 * random());
      this.#stones[3 * k + 1] = heightMm * (0.02 + 0.92 * random());
      this.#stones[3 * k + 2] = 1.4 + 3.4 * random() ** 2.4;
    }
  }

  /** Roots wandering down from the turf, half sunk into the face, thinning to their tips. */
  #growRoots(): BufferGeometry {
    const positions = new Float32Array(ROOTS * (RINGS + 1) * SIDES * 3);
    const normals = new Float32Array(positions.length);
    for (let root = 0; root < ROOTS; root++) this.#growRoot(root, positions, normals);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    geometry.setIndex(this.#index);
    return geometry;
  }

  #growRoot(root: number, positions: Float32Array, normals: Float32Array): void {
    const { widthMm, heightMm, z } = this.#face;
    const random = randomStream(root * 31 + 900);
    const start = widthMm * (0.03 + 0.94 * random());
    const length = 16 + 62 * random() ** 1.6;
    const radius = 0.16 + 0.75 * random() ** 3;
    const drift = (random() - 0.5) * 1.1;
    const [phase, wave] = [random() * 6, 1.5 + 3 * random()];
    for (let ring = 0; ring <= RINGS; ring++) {
      const u = ring / RINGS;
      const x = start + drift * length * u + wave * Math.sin(u * 7 + phase) * u ** 0.6;
      const y = heightMm - 0.6 - length * u;
      const slope = drift + ((wave * 7) / length) * Math.cos(u * 7 + phase) * u ** 0.6;
      const across = 1 / Math.hypot(1, slope);
      const m = root * (RINGS + 1) + ring;
      this.#middles[2 * m] = x;
      this.#middles[2 * m + 1] = y;
      for (let side = 0; side < SIDES; side++) {
        const angle = (side / SIDES) * Math.PI * 2;
        const r = radius * (1 - u * 0.85) * (1 + 0.12 * Math.sin(u * 90 + side * 2));
        const nx = Math.cos(angle) * across;
        const ny = Math.cos(angle) * slope * across;
        const nz = Math.sin(angle);
        positions.set([x + nx * r, y + ny * r, z + r * 0.35 + nz * r], (m * SIDES + side) * 3);
        normals.set([nx, ny, nz], (m * SIDES + side) * 3);
      }
    }
  }
}
