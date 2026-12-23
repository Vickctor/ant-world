import { BackdropMaterial } from '../gfx/materials/BackdropMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';
import { type Color, Mesh, SphereGeometry, type Vector3 } from '../gfx/three';

const RADIUS_MM = 12_000;
/** Drawn before everything: all else is in front of it. */
const FIRST = -10;

/** The wood round an ant's eye (M9-01b): one ball that goes with the camera, one draw call. */
export class EyeBackdrop {
  readonly object: Mesh;
  readonly #material: BackdropMaterial;

  constructor(look: SeasonLook) {
    this.#material = new BackdropMaterial(look);
    this.object = new Mesh(new SphereGeometry(RADIUS_MM, 48, 24), this.#material);
    this.object.name = 'EyeBackdrop';
    this.object.renderOrder = FIRST;
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  setLight(brightness: number, haze: Color): void {
    this.#material.brightness.value = brightness;
    this.#material.haze.value = haze;
  }

  /** Round the camera at `eye`. */
  follow(eye: Vector3): void {
    this.object.position.copy(eye);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#material.dispose();
  }
}
