import { Group, type Material, Mesh, type PerspectiveCamera } from '@view3d/gfx/three';
import { bakeModels, type ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { FAR_LEVEL, type LevelReach, woodLevel } from './woodLevel';

/** A chunk that has to be baked before it can be seen. */
const NO_LEVEL = -1;

interface Chunk {
  readonly x: number;
  readonly z: number;
  copies: readonly ModelCopy[];
  mesh: Mesh | null;
  level: number;
}

/**
 * Copies of the forest's models in squares, a mesh each, in the detail their distance from the
 * camera asks (M7-03a). At most one square is baked per frame, the nearest first, so neither a
 * moving camera nor an exploring colony makes the picture stutter.
 */
export class LodChunks {
  readonly object = new Group();
  readonly sizeMm: number;
  readonly #models: ForestModels;
  readonly #reach: LevelReach;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #chunks = new Map<string, Chunk>();

  constructor(
    sizeMm: number,
    reach: LevelReach,
    models: ForestModels,
    heightAt: (x: number, z: number) => number,
  ) {
    this.sizeMm = sizeMm;
    this.#reach = reach;
    this.#models = models;
    this.#heightAt = heightAt;
  }

  /** What stands in the square (i, j), which reaches from (i, j) × the size to the next one. */
  set(i: number, j: number, copies: readonly ModelCopy[]): void {
    const key = `${i},${j}`;
    const known = this.#chunks.get(key);
    if (known) {
      known.copies = copies;
      known.level = NO_LEVEL;
      return;
    }
    const x = (i + 0.5) * this.sizeMm;
    const z = (j + 0.5) * this.sizeMm;
    this.#chunks.set(key, { x, z, copies, mesh: null, level: NO_LEVEL });
  }

  /** Every square is baked anew, one by one: a model has changed. */
  refresh(): void {
    for (const chunk of this.#chunks.values()) chunk.level = NO_LEVEL;
  }

  /** Bakes every square at once in its plainest form, so the whole forest is there. */
  bakeAll(material: Material): void {
    for (const chunk of this.#chunks.values()) this.#bake(chunk, FAR_LEVEL, material);
  }

  /** Once per frame: bakes the nearest square that is not in the detail it should be. */
  update(camera: PerspectiveCamera, material: Material): void {
    const { x, y, z } = camera.position;
    const half = this.sizeMm / 2;
    let nearest: Chunk | null = null;
    let nearestMm = Number.POSITIVE_INFINITY;
    for (const chunk of this.#chunks.values()) {
      const dx = Math.max(0, Math.abs(chunk.x - x) - half);
      const dz = Math.max(0, Math.abs(chunk.z - z) - half);
      const far = Math.hypot(dx, y, dz);
      if (far >= nearestMm || woodLevel(far, chunk.level, this.#reach) === chunk.level) continue;
      nearestMm = far;
      nearest = chunk;
    }
    if (nearest) this.#bake(nearest, woodLevel(nearestMm, nearest.level, this.#reach), material);
  }

  dispose(): void {
    for (const { mesh } of this.#chunks.values()) mesh?.geometry.dispose();
  }

  #bake(chunk: Chunk, level: number, material: Material): void {
    const geometry = bakeModels(chunk.copies, level, this.#models, this.#heightAt);
    chunk.level = level;
    if (!geometry) return;
    if (chunk.mesh) {
      chunk.mesh.geometry.dispose();
      chunk.mesh.geometry = geometry;
      return;
    }
    // Casts no shadow: the shadow map only covers the clearing, far from here.
    chunk.mesh = new Mesh(geometry, material);
    this.object.add(chunk.mesh);
  }
}
