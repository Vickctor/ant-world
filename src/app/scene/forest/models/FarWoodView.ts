import type { BigForest } from '@domain/world/BigForest';
import { Group, type Material, Mesh, type PerspectiveCamera } from '@view3d/gfx/three';
import { bakeModels, type ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { branchesUnder, logCopies, trunkCopy } from './woodCopies';
import { FAR_LEVEL, woodLevel } from './woodLevel';

/** The side of a square drawn as one mesh (mm). */
const CHUNK_MM = 2_500;

interface Chunk {
  readonly x: number;
  readonly z: number;
  readonly copies: ModelCopy[];
  mesh: Mesh | null;
  level: number;
}

/**
 * The 20 m forest's big trees and logs, seen from afar whether an ant has been there or not
 * (M7-02c3, M7-03a): a mesh per 2.5 m square, in the detail its distance from the camera asks.
 * At most one is baked again per frame, so a moving camera does not make the picture stutter.
 */
export class FarWoodView {
  readonly object = new Group();
  readonly #forest: BigForest;
  readonly #models: ForestModels;
  readonly #chunks: Chunk[];
  #version = -1;

  constructor(forest: BigForest, models: ForestModels) {
    this.object.name = 'FarWood';
    this.#forest = forest;
    this.#models = models;
    this.#chunks = chunksOf(forest);
  }

  update(camera: PerspectiveCamera, material: Material | null): void {
    if (!material || !this.#models.ready) return;
    if (this.#models.version !== this.#version) {
      this.#version = this.#models.version;
      for (const chunk of this.#chunks) this.#bake(chunk, FAR_LEVEL, material);
      return;
    }
    const { x, y, z } = camera.position;
    let nearest: Chunk | null = null;
    let nearestMm = Number.POSITIVE_INFINITY;
    for (const chunk of this.#chunks) {
      const dx = Math.max(0, Math.abs(chunk.x - x) - CHUNK_MM / 2);
      const dz = Math.max(0, Math.abs(chunk.z - z) - CHUNK_MM / 2);
      const far = Math.hypot(dx, y, dz);
      if (far >= nearestMm || woodLevel(far, chunk.level) === chunk.level) continue;
      nearestMm = far;
      nearest = chunk;
    }
    if (nearest) this.#bake(nearest, woodLevel(nearestMm, nearest.level), material);
  }

  dispose(): void {
    for (const { mesh } of this.#chunks) mesh?.geometry.dispose();
  }

  #bake(chunk: Chunk, level: number, material: Material): void {
    const heightAt = (x: number, z: number) => this.#forest.heightAt(x, z);
    const geometry = bakeModels(chunk.copies, level, this.#models, heightAt);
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

/** The forest's trees, logs and the branches under the trees, by the square they stand in. */
function chunksOf(forest: BigForest): Chunk[] {
  const chunks = new Map<string, Chunk>();
  const put = (at: { readonly x: number; readonly z: number }, copies: readonly ModelCopy[]) => {
    const i = Math.floor(at.x / CHUNK_MM);
    const j = Math.floor(at.z / CHUNK_MM);
    const key = `${i},${j}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      const middle = (k: number) => (k + 0.5) * CHUNK_MM;
      chunk = { x: middle(i), z: middle(j), copies: [], mesh: null, level: FAR_LEVEL };
      chunks.set(key, chunk);
    }
    chunk.copies.push(...copies);
  };
  for (const tree of forest.layout.trees) put(tree, [trunkCopy(tree), ...branchesUnder(tree)]);
  for (const log of forest.layout.logs) put(log, logCopies(log));
  return [...chunks.values()];
}
