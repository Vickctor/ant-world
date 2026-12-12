import { Color, DirectionalLight, Group, HemisphereLight } from '../gfx/three';

export interface LightingOptions {
  /** Shadow map resolution: 2048 high, 1024 medium; 0 disables the shadow (low tier). */
  readonly shadowMapSize: number;
  /** Re-render the shadow map only every n-th frame (medium tier: 2, i.e. 30 Hz). */
  readonly shadowEveryNthFrame: number;
  /** Half extent of the shadowed area around the farm centre (mm). */
  readonly shadowHalfExtentMm: number;
  /** Farm centre the key light aims at (mm). */
  readonly target: readonly [number, number, number];
}

/**
 * One shadow-casting key light about 30° off the viewing direction (docs/ASSETS.md), plus a
 * sky/ground fill. The day cycle (M1-10) will interpolate their colours; here they are fixed.
 */
export class LightingRig {
  readonly object = new Group();
  readonly #sun = new DirectionalLight(new Color(1, 0.95, 0.86), 2.6);
  readonly #sky = new HemisphereLight(new Color(0.75, 0.82, 0.95), new Color(0.35, 0.27, 0.2), 1.1);
  readonly #everyNth: number;

  constructor(options: LightingOptions) {
    this.object.name = 'Lighting';
    const [x, y, z] = options.target;
    this.#sun.position.set(x + 220, y + 300, z + 420);
    this.#sun.target.position.set(x, y, z);
    this.#everyNth = Math.max(1, Math.round(options.shadowEveryNthFrame));

    if (options.shadowMapSize > 0) {
      const shadow = this.#sun.shadow;
      const half = options.shadowHalfExtentMm;
      this.#sun.castShadow = true;
      shadow.mapSize.set(options.shadowMapSize, options.shadowMapSize);
      shadow.camera.left = -half;
      shadow.camera.right = half;
      shadow.camera.top = half;
      shadow.camera.bottom = -half;
      shadow.camera.near = 100;
      shadow.camera.far = 1_200;
      shadow.bias = -0.0005;
      shadow.normalBias = 0.05;
      shadow.autoUpdate = this.#everyNth === 1;
    }
    this.object.add(this.#sun, this.#sun.target, this.#sky);
  }

  /** Per frame: decides whether the shadow map is redrawn this frame. */
  update(frame: number): void {
    if (this.#everyNth > 1 && frame % this.#everyNth === 0) {
      this.#sun.shadow.needsUpdate = true;
    }
  }
}
