import type { GardenGround } from '@domain/world/GardenGround';
import { Group, type Material, Mesh } from '@view3d/gfx/three';
import { bakeModels } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { type NearWood, nearWood } from './nearWood';

/**
 * The 2 m forest's trunks, logs, branches and litter (M7-03a): two meshes, baked when all their
 * models have come.
 */
export class NearWoodView {
  readonly object = new Group();
  readonly #copies: NearWood;
  readonly #ground: GardenGround;
  readonly #models: ForestModels;
  #version = -1;

  constructor(ground: GardenGround, models: ForestModels) {
    this.object.name = 'NearWood';
    this.#ground = ground;
    this.#models = models;
    this.#copies = nearWood(ground);
  }

  /** Bakes the meshes (again) once the models have changed; `material` null: not there yet. */
  update(material: Material | null): void {
    if (!material || !this.#models.ready || this.#models.version === this.#version) return;
    this.#version = this.#models.version;
    this.#clear();
    this.#add('Wood', this.#copies.wood, 0, material);
    this.#add('Litter', this.#copies.litter, 1, material);
  }

  dispose(): void {
    this.#clear();
  }

  #add(name: string, copies: NearWood['wood'], lod: number, material: Material): void {
    const heightAt = (x: number, z: number) => this.#ground.terrain.heightAt(x, z);
    const geometry = bakeModels(copies, lod, this.#models, heightAt);
    if (!geometry) return;
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.object.add(mesh);
  }

  #clear(): void {
    for (const child of this.object.children) (child as Mesh).geometry.dispose();
    this.object.clear();
  }
}
