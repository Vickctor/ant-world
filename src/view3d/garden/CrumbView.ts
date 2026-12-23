import { GrainMaterial } from '../gfx/realistic/GrainMaterial';
import type { ScanMaps } from '../gfx/realistic/ScanMaps';
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { buildGrain } from '../shapes/grain';
import { randomStream } from '../shapes/noise';

const SHAPES = 3;
/** A pebble for this many crumbs. */
const CRUMBS_PER_PEBBLE = 60;
/** The crumbs begin to show when the camera is this near (mm), and all do from here. */
const SHOWN_FROM_MM = 420;
const SHOWN_ALL_MM = 200;
/** The share of the crumbs thrown round the entrance; the rest lies on the clearing. */
const ON_MOUND = 0.6;
/** How deep a grain sits in the ground, as a share of its size. */
const SINK = 0.18;

/** Where loose soil may lie. */
export interface CrumbGround {
  readonly entrance: { readonly x: number; readonly z: number; readonly holeRadiusMm: number };
  /** How far from the entrance the clearing's crumbs reach. */
  readonly reachMm: number;
  readonly heightAt: HeightAt;
  /** False under grass, stones and plants. */
  readonly bare: (x: number, z: number) => boolean;
}

export interface Crumb {
  readonly x: number;
  readonly z: number;
  readonly mm: number;
  readonly stone: boolean;
}

interface Batch {
  readonly mesh: InstancedMesh;
  readonly at: Float32Array;
  placed: number;
}

/**
 * Crumbs of soil and small pebbles lying about the nest's entrance (MR-02), only for the eye:
 * the ants walk over them. They come one by one as the camera nears, so none is drawn from
 * afar. When the mound grows, `settle` lays them on it again.
 */
export class CrumbView {
  readonly object = new Group();
  readonly #ground: CrumbGround;
  readonly #materials: readonly GrainMaterial[];
  readonly #batches: Batch[] = [];

  constructor(count: number, soil: ScanMaps, stone: ScanMaps, ground: CrumbGround) {
    this.object.name = 'Crumbs';
    this.object.visible = false;
    this.#ground = ground;
    const [crumb, pebble] = [new GrainMaterial(soil, 'crumb'), new GrainMaterial(stone, 'pebble')];
    this.#materials = [crumb, pebble];
    const share = Math.ceil(count / SHAPES);
    for (let shape = 0; shape < SHAPES; shape++) {
      this.#scatter(crumb, share, shape, false);
      this.#scatter(pebble, Math.ceil(share / CRUMBS_PER_PEBBLE), shape + SHAPES, true);
    }
    this.settle();
  }

  /** Once per frame: more of them show the nearer the camera is to the entrance. */
  update(eye: { readonly x: number; readonly y: number; readonly z: number }): void {
    const { x, z } = this.#ground.entrance;
    const far = Math.max(eye.y, Math.hypot(eye.x - x, eye.y, eye.z - z) - this.#ground.reachMm);
    const share = Math.min(1, (SHOWN_FROM_MM - far) / (SHOWN_FROM_MM - SHOWN_ALL_MM));
    this.object.visible = share > 0;
    if (share <= 0) return;
    for (const batch of this.#batches) batch.mesh.count = Math.ceil(batch.placed * share);
  }

  /** Lays every grain on the ground as it is now. */
  settle(): void {
    const matrix = new Matrix4();
    const at = new Vector3();
    const size = new Vector3();
    const turn = new Quaternion();
    for (const { mesh, at: places, placed } of this.#batches) {
      const random = randomStream(places.length);
      for (let k = 0; k < placed; k++) {
        const [x, z, mm] = [places[3 * k] ?? 0, places[3 * k + 1] ?? 0, places[3 * k + 2] ?? 0];
        at.set(x, this.#ground.heightAt(x, z) + mm * SINK, z);
        turn.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
        mesh.setMatrixAt(k, matrix.compose(at, turn, size.setScalar(mm)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * The grain of at least `leastMm` lying within `reach` of (x, z), or null; `take`: it is hers
   * now and lies here no more (M9-08).
   */
  near(x: number, z: number, reach: number, leastMm: number, take: boolean): Crumb | null {
    if (!this.object.visible) return null;
    for (let b = 0; b < this.#batches.length; b++) {
      const batch = this.#batches[b] as Batch;
      const k = nearIn(batch, x, z, reach, leastMm);
      if (k < 0) continue;
      const [cx = 0, cz = 0, mm = 0] = batch.at.subarray(3 * k, 3 * k + 3);
      if (take) {
        batch.at[3 * k + 2] = 0;
        batch.mesh.setMatrixAt(k, new Matrix4().makeScale(0, 0, 0));
        batch.mesh.instanceMatrix.needsUpdate = true;
      }
      return { x: cx, z: cz, mm, stone: b % 2 === 1 };
    }
    return null;
  }

  dispose(): void {
    for (const { mesh } of this.#batches) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const material of this.#materials) material.dispose();
  }

  #scatter(material: GrainMaterial, share: number, seed: number, pebble: boolean): void {
    const mesh = new InstancedMesh(
      buildGrain(seed, pebble ? 2 : 0, pebble ? 0.1 : 1),
      material,
      share,
    );
    const random = randomStream(seed * 97 + share);
    const at = new Float32Array(share * 3);
    const tint = new Color();
    let placed = 0;
    for (let k = 0; k < share; k++) {
      const mm = this.#place(random, pebble, at, placed * 3);
      if (mm <= 0) continue;
      const light = 0.65 + 0.75 * random();
      mesh.setColorAt(placed, tint.setRGB(light * 1.04, light, light * (0.88 + 0.1 * random())));
      placed++;
    }
    mesh.receiveShadow = true;
    // They lie round the entrance, which is what is looked at when they show at all.
    mesh.frustumCulled = false;
    this.#batches.push({ mesh, at, placed });
    this.object.add(mesh);
  }

  /** Writes one grain's place and size at `o`; returns its size, 0 where it cannot lie. */
  #place(random: () => number, pebble: boolean, out: Float32Array, o: number): number {
    const { entrance, reachMm, bare } = this.#ground;
    const near = !pebble && random() < ON_MOUND;
    const from = entrance.holeRadiusMm + 1;
    const r = near ? from + 32 * random() ** 1.25 : from + 8 + reachMm * Math.sqrt(random());
    const angle = random() * Math.PI * 2;
    const x = entrance.x + Math.cos(angle) * r;
    const z = entrance.z + Math.sin(angle) * r;
    // Low enough to walk over: the bigger stones are solid (M9-07, CLEARING_DETAIL).
    const mm = pebble ? 0.9 + 0.7 * random() ** 3 : 0.35 + 1.1 * random() ** 3;
    if (!bare(x, z)) return 0;
    out[o] = x;
    out[o + 1] = z;
    out[o + 2] = mm;
    return mm;
  }
}

/** The number of a grain drawn within `reach` of (x, z), or −1. */
function nearIn({ at, mesh, placed }: Batch, x: number, z: number, reach: number, least: number) {
  const count = Math.min(placed, mesh.count);
  for (let k = 0; k < count; k++) {
    const mm = at[3 * k + 2] ?? 0;
    if (mm < least) continue;
    if (Math.hypot((at[3 * k] ?? 0) - x, (at[3 * k + 1] ?? 0) - z) - mm / 2 < reach) return k;
  }
  return -1;
}
