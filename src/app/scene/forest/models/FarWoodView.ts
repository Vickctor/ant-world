import { FOREST_DETAIL } from '@content/forestDetail';
import type { BigForest } from '@domain/world/BigForest';
import type { Material, Object3D, PerspectiveCamera } from '@view3d/gfx/three';
import type { ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { LodChunks } from './LodChunks';
import { branchesUnder, logCopies, trunkCopy } from './woodCopies';

/** The side of a square drawn as one mesh (mm). */
const CHUNK_MM = 2_500;

/**
 * The 20 m forest's big trees and logs, seen from afar whether an ant has been there or not
 * (M7-02c3, M7-03a).
 */
export class FarWoodView {
  readonly #chunks: LodChunks;
  readonly #models: ForestModels;
  #version = -1;

  constructor(forest: BigForest, models: ForestModels) {
    this.#models = models;
    const heightAt = (x: number, z: number) => forest.heightAt(x, z);
    this.#chunks = new LodChunks(CHUNK_MM, FOREST_DETAIL.wood, models, heightAt, false);
    this.#chunks.object.name = 'FarWood';
    fill(this.#chunks, forest);
  }

  get object(): Object3D {
    return this.#chunks.object;
  }

  update(dt: number, camera: PerspectiveCamera, material: Material | null): void {
    if (!material || !this.#models.ready) return;
    if (this.#models.version === this.#version) {
      this.#chunks.update(dt, camera, material);
      return;
    }
    this.#version = this.#models.version;
    this.#chunks.bakeAll(material);
  }

  dispose(): void {
    this.#chunks.dispose();
  }
}

/** The forest's trees, logs and the branches under the trees, by the square they stand in. */
function fill(chunks: LodChunks, forest: BigForest): void {
  const squares = new Map<string, { i: number; j: number; copies: ModelCopy[] }>();
  const put = (at: { readonly x: number; readonly z: number }, copies: readonly ModelCopy[]) => {
    const i = Math.floor(at.x / CHUNK_MM);
    const j = Math.floor(at.z / CHUNK_MM);
    const key = `${i},${j}`;
    const square = squares.get(key) ?? { i, j, copies: [] };
    square.copies.push(...copies);
    squares.set(key, square);
  };
  for (const tree of forest.layout.trees) put(tree, [trunkCopy(tree), ...branchesUnder(tree)]);
  for (const log of forest.layout.logs) put(log, logCopies(log));
  for (const { i, j, copies } of squares.values()) chunks.set(i, j, copies);
}
