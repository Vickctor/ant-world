import type { CanopyShade } from '../gfx/CanopyShade';
import { MotesMaterial } from '../gfx/materials/MotesMaterial';
import { BufferAttribute, BufferGeometry, Mesh } from '../gfx/three';
import type { ViewFocus } from '../scene/ViewFocus';

const MOTES = 260;
/** They show from this near the place looked at (mm), all of them from half as far. */
const SEEN_MM = 900;
/** Drawn after the ground and the plants. */
const RENDER_ORDER = 7;

/** The dust that glints in the sun between the leaves' shadows (M7-04); one draw, on the GPU. */
export class SunMotes {
  readonly mesh: Mesh;
  readonly #material: MotesMaterial;

  constructor(canopy: CanopyShade) {
    this.#material = new MotesMaterial((x, z) => canopy.light(x, z));
    this.mesh = new Mesh(motes(MOTES), this.#material);
    this.mesh.name = 'SunMotes';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = RENDER_ORDER;
    this.mesh.visible = false;
  }

  /** Once per frame: the wind's clock (s), and how strong the sun is, 0 … 1. */
  update(seconds: number, sun: number, focus: ViewFocus | null): void {
    const near = focus ? Math.min(1, Math.max(0, (2 * (SEEN_MM - focus.distance)) / SEEN_MM)) : 0;
    const strength = near * sun;
    this.mesh.visible = strength > 0;
    if (!focus || strength <= 0) return;
    this.#material.time.value = seconds;
    this.#material.strength.value = strength;
    this.#material.middle.value.set(focus.x, focus.y, focus.z);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.#material.dispose();
  }
}

/** The squares' places in the box, spread evenly by a fixed hash. */
function motes(count: number): BufferGeometry {
  const place = new Float32Array(count * 16);
  const corner = new Float32Array(count * 8);
  const index = new Uint16Array(count * 6);
  for (let k = 0; k < count; k++) {
    // Steps of irrational parts: even over the box, in no pattern.
    const spot = [
      (k * 0.7548777) % 1,
      (k * 0.5698403) % 1,
      (k * 0.4301597) % 1,
      (k * 0.618034) % 1,
    ];
    for (let c = 0; c < 4; c++) {
      place.set(spot, (k * 4 + c) * 4);
      corner.set([c === 0 || c === 3 ? -1 : 1, c < 2 ? -1 : 1], (k * 4 + c) * 2);
    }
    const a = k * 4;
    index.set([a, a + 1, a + 2, a, a + 2, a + 3], k * 6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 12), 3));
  geometry.setAttribute('mote', new BufferAttribute(place, 4));
  geometry.setAttribute('corner', new BufferAttribute(corner, 2));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}
