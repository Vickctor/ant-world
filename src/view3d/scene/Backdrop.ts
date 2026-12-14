import type { AssetLoader } from '../assets/AssetLoader';
import { BackdropMaterial } from '../gfx/materials/BackdropMaterial';
import { CylinderGeometry, Mesh } from '../gfx/three';

/** Where the backdrop stands around the patch centre (mm). */
export interface BackdropShape {
  readonly radiusMm: number;
  readonly heightMm: number;
  /** The bottom edge's height: a little below the ground, so no seam shows. */
  readonly baseMm: number;
  /** How many times the strip goes round; the circumference over the strip's width. */
  readonly repeats: number;
}

const SEGMENTS = 96;

/**
 * The garden's surroundings (docs/PLAN.md "Környezet"): the baked hedge and fence on the inside
 * of an open cylinder far around the patch, so wherever the camera turns the garden ends in a
 * garden, not in empty space. One draw call; it casts and receives no shadows.
 */
export class Backdrop {
  readonly object: Mesh;
  readonly #material: BackdropMaterial;
  readonly #loader: AssetLoader;
  readonly #unsubscribe: () => void;

  constructor(loader: AssetLoader, shape: BackdropShape) {
    this.#loader = loader;
    loader.retain('garden_backdrop');
    const handle = loader.get('garden_backdrop');
    this.#material = new BackdropMaterial(handle.data, shape.repeats);
    const geometry = new CylinderGeometry(
      shape.radiusMm,
      shape.radiusMm,
      shape.heightMm,
      SEGMENTS,
      1,
      true,
    );
    geometry.translate(0, shape.heightMm / 2 + shape.baseMm, 0);
    this.object = new Mesh(geometry, this.#material);
    this.object.name = 'Backdrop';
    this.#unsubscribe = loader.onChange('garden_backdrop', (next) => {
      this.#material.setMap(next.data);
    });
  }

  /** How bright the baked backdrop is drawn (M1-12): 1 by day, less at dusk and night. */
  setBrightness(brightness: number): void {
    this.#material.brightness.value = brightness;
  }

  dispose(): void {
    this.#unsubscribe();
    this.object.geometry.dispose();
    this.#material.dispose();
    this.#loader.release('garden_backdrop');
  }
}
