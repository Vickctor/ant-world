import { Group, type Material, Mesh, type PerspectiveCamera } from '@view3d/gfx/three';
import { bakeModels, type ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { FAR_LEVEL, type LevelReach, woodLevel } from './woodLevel';

/** A chunk that has to be baked before it can be seen. */
const NO_LEVEL = -1;
/** A level of detail takes over from another in this long (s). */
const BLEND_S = 0.45;

interface Chunk {
  readonly x: number;
  readonly z: number;
  copies: readonly ModelCopy[];
  mesh: Mesh | null;
  level: number;
  /** The mesh it had before, while the new one takes over. */
  leaving: Mesh | null;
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
  readonly #leafed: boolean;
  readonly #chunks = new Map<string, Chunk>();
  readonly #changing = new Set<Chunk>();

  constructor(
    sizeMm: number,
    reach: LevelReach,
    models: ForestModels,
    heightAt: (x: number, z: number) => number,
    leafed: boolean,
  ) {
    this.#leafed = leafed;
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
    this.#chunks.set(key, { x, z, copies, mesh: null, level: NO_LEVEL, leaving: null });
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
  update(dt: number, camera: PerspectiveCamera, material: Material): void {
    this.#blend(dt);
    const { x, y, z } = camera.position;
    const half = this.sizeMm / 2;
    let nearest: Chunk | null = null;
    let nearestMm = Number.POSITIVE_INFINITY;
    for (const chunk of this.#chunks.values()) {
      const dx = Math.max(0, Math.abs(chunk.x - x) - half);
      const dz = Math.max(0, Math.abs(chunk.z - z) - half);
      const far = Math.hypot(dx, y, dz);
      if (
        chunk.leaving ||
        far >= nearestMm ||
        woodLevel(far, chunk.level, this.#reach) === chunk.level
      )
        continue;
      nearestMm = far;
      nearest = chunk;
    }
    if (nearest) this.#bake(nearest, woodLevel(nearestMm, nearest.level, this.#reach), material);
  }

  dispose(): void {
    for (const { mesh, leaving } of this.#chunks.values()) {
      mesh?.geometry.dispose();
      leaving?.geometry.dispose();
    }
  }

  #bake(chunk: Chunk, level: number, material: Material): void {
    const geometry = bakeModels(chunk.copies, level, this.#models, this.#heightAt, this.#leafed);
    chunk.level = level;
    if (!geometry) return;
    chunk.leaving?.geometry.dispose();
    chunk.leaving?.removeFromParent();
    chunk.leaving = chunk.mesh;
    // Casts no shadow: the shadow map only covers the clearing, far from here.
    chunk.mesh = new Mesh(geometry, material);
    this.object.add(chunk.mesh);
    if (!chunk.leaving) return;
    chunk.mesh.userData.shown = 0;
    chunk.leaving.userData.shown = -1;
    this.#changing.add(chunk);
  }

  /** The new meshes take over dot by dot, so no level of detail jumps into view (MR-05). */
  #blend(dt: number): void {
    for (const chunk of this.#changing) {
      const { mesh, leaving } = chunk;
      if (!mesh || !leaving) continue;
      const shown = Math.min(1, (mesh.userData.shown as number) + dt / BLEND_S);
      mesh.userData.shown = shown;
      leaving.userData.shown = Math.min(-0.001, shown - 1);
      if (shown < 1) continue;
      leaving.geometry.dispose();
      this.object.remove(leaving);
      chunk.leaving = null;
      this.#changing.delete(chunk);
    }
  }
}
