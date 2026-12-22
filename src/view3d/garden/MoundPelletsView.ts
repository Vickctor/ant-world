import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import { GrainMaterial } from '../gfx/realistic/GrainMaterial';
import type { ScanMaps } from '../gfx/realistic/ScanMaps';
import { BufferGeometry, Mesh } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { buildGrain } from '../shapes/grain';

/** A pellet: about 1 mm across (ADR-0053), a lump of crumbs. */
const PELLET_RADIUS_MM = 0.5;
/** The ball sits this deep in the ground (mm), so it rests on it instead of floating. */
const SINK_MM = 0.15;
/** Pellets differ a little in size. */
const SIZE_SPREAD = 0.25;

/**
 * The latest soil pellets on the mound (M3-01b, ADR-0054): one small ball per pellet, at the
 * ground's height where it was dropped; older ones have merged into the mound's height. One
 * draw call, baked again only when the pellets change (like the midden's pieces).
 */
export class MoundPelletsView {
  readonly object: Mesh;
  readonly #ball = buildGrain(3, 1, 1);
  readonly #placements: Float32Array;
  readonly #heightAt: HeightAt;

  /** `soil`: the scanned earth the pellets are made of. */
  constructor(capacity: number, heightAt: HeightAt, soil: ScanMaps) {
    this.object = new Mesh(new BufferGeometry(), new GrainMaterial(soil, 'crumb'));
    this.object.name = 'MoundPellets';
    this.object.receiveShadow = true;
    this.#placements = new Float32Array(Math.max(1, capacity) * COPY_FLOATS);
    this.#heightAt = heightAt;
  }

  /** Puts a ball at each of the first `count` (x, z) pairs of `recent`. */
  sync(recent: Float32Array, count: number): void {
    const placements = this.#placements;
    const n = Math.min(count, placements.length / COPY_FLOATS, recent.length / 2);
    for (let k = 0; k < n; k++) {
      const x = recent[2 * k] ?? 0;
      const z = recent[2 * k + 1] ?? 0;
      const size = 1 + SIZE_SPREAD * (2 * copyHash(k, 1) - 1);
      const p = k * COPY_FLOATS;
      placements[p] = x;
      placements[p + 1] = this.#heightAt(x, z) + (PELLET_RADIUS_MM - SINK_MM) * size;
      placements[p + 2] = z;
      placements[p + 3] = copyHash(k, 2) * Math.PI * 2;
      placements[p + 4] = size;
    }
    this.object.geometry.dispose();
    this.object.geometry = bakeCopies(this.#ball, placements, n);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#ball.dispose();
    (this.object.material as GrainMaterial).dispose();
  }
}
