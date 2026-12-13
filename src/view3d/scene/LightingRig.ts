import { Color, DirectionalLight, Group, HemisphereLight } from '../gfx/three';

export interface LightingOptions {
  /** Shadow map resolution: 2048 high, 1024 medium; 0 disables the shadow (low tier). */
  readonly shadowMapSize: number;
  /** Re-render the shadow map only every n-th frame (medium tier: 2, i.e. 30 Hz). */
  readonly shadowEveryNthFrame: number;
}

/** Where the key light shines: the centre of the view and the area that gets shadows (mm). */
export interface LightingAim {
  readonly target: readonly [number, number, number];
  /** Sun position relative to the target. */
  readonly sunOffset: readonly [number, number, number];
  /** Half extent of the shadowed area around the target. */
  readonly shadowHalfExtentMm: number;
}

/**
 * One shadow-casting key light plus a sky/ground fill (docs/ASSETS.md). Each view aims it at
 * its own area: from high above in the garden, about 30° off the viewing direction in the
 * nest slice. The day cycle (M1-10) will move and tint it; here it is fixed.
 */
export class LightingRig {
  readonly object = new Group();
  readonly #sun = new DirectionalLight(new Color(1, 0.95, 0.86), 2.6);
  readonly #sky = new HemisphereLight(new Color(0.75, 0.82, 0.95), new Color(0.35, 0.27, 0.2), 1.1);
  readonly #everyNth: number;

  constructor(options: LightingOptions, aim: LightingAim) {
    this.object.name = 'Lighting';
    this.#everyNth = Math.max(1, Math.round(options.shadowEveryNthFrame));
    if (options.shadowMapSize > 0) {
      const shadow = this.#sun.shadow;
      this.#sun.castShadow = true;
      shadow.mapSize.set(options.shadowMapSize, options.shadowMapSize);
      shadow.bias = -0.0005;
      shadow.normalBias = 0.05;
      shadow.autoUpdate = this.#everyNth === 1;
    }
    this.aim(aim);
    this.object.add(this.#sun, this.#sun.target, this.#sky);
  }

  /** Points the key light and its shadow at another area; the shadow is redrawn next frame. */
  aim(aim: LightingAim): void {
    const [x, y, z] = aim.target;
    const [dx, dy, dz] = aim.sunOffset;
    this.#sun.position.set(x + dx, y + dy, z + dz);
    this.#sun.target.position.set(x, y, z);
    this.#sun.target.updateMatrixWorld();

    const half = aim.shadowHalfExtentMm;
    const distance = Math.hypot(dx, dy, dz);
    const camera = this.#sun.shadow.camera;
    camera.left = -half;
    camera.right = half;
    camera.top = half;
    camera.bottom = -half;
    camera.near = Math.max(1, distance - 2 * half);
    camera.far = distance + 2 * half;
    camera.updateProjectionMatrix();
    this.#sun.shadow.needsUpdate = true;
  }

  /** Per frame: decides whether the shadow map is redrawn this frame. */
  update(frame: number): void {
    if (this.#everyNth > 1 && frame % this.#everyNth === 0) {
      this.#sun.shadow.needsUpdate = true;
    }
  }
}
