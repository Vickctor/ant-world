import { HorizonMaterial } from '../gfx/materials/HorizonMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';
import { type Color, CylinderGeometry, Mesh } from '../gfx/three';

const SEGMENTS = 96;
const HEIGHT_MM = 2_600;
/** Its foot is below the ground, so no gap shows on the rolling floor. */
const SINK_MM = 120;

/**
 * What closes the view all round (MR-05): more forest in the mist, on the inside of an open
 * cylinder far around the clearing. One draw call; it casts and receives no shadows.
 */
export class ForestHorizon {
  readonly object: Mesh;
  readonly #material: HorizonMaterial;

  constructor(radiusMm: number, look: SeasonLook) {
    const size = { roundMm: 2 * Math.PI * radiusMm, heightMm: HEIGHT_MM };
    this.#material = new HorizonMaterial(size, look);
    const geometry = new CylinderGeometry(radiusMm, radiusMm, HEIGHT_MM, SEGMENTS, 1, true);
    geometry.translate(0, HEIGHT_MM / 2 - SINK_MM, 0);
    this.object = new Mesh(geometry, this.#material);
    this.object.name = 'ForestHorizon';
  }

  /** The day's brightness (M1-12), 1 by day; `haze`: the scene's, followed as it changes. */
  setLight(brightness: number, haze: Color): void {
    this.#material.haze.value = haze;
    this.#material.brightness.value = brightness;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#material.dispose();
  }
}
