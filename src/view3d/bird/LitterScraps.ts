import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from '../gfx/three';
import { hash2 } from '../shapes/noise';

/** So many scraps in all, and in one burst. */
const SCRAPS = 48;
const BURST = { peck: 9, land: 14 } as const;
/** They fall slower than a stone (mm/s²), and lie for a while before they are put away (s). */
const FALL = 3_400;
const LIES_S = 2.4;
const FADES_S = 0.5;
const TINTS = [0x4a3520, 0x6d5130, 0x2f2417, 0x8a7446] as const;

interface Scrap {
  bornMs: number;
  readonly from: Vector3;
  readonly speed: Vector3;
  readonly axis: Vector3;
  landS: number;
  size: number;
}

/** Bits of dry leaf and bark the bird throws up as it pecks and lands (MV-01). */
export class LitterScraps {
  readonly mesh: InstancedMesh;
  readonly #scraps: Scrap[];
  readonly #heightAt: (x: number, z: number) => number;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #at = new Vector3();
  readonly #scale = new Vector3();
  #next = 0;
  #lying = false;

  constructor(heightAt: (x: number, z: number) => number) {
    this.#heightAt = heightAt;
    const material = new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide });
    this.mesh = new InstancedMesh(scrapShape(), material, SCRAPS);
    this.mesh.name = 'LitterScraps';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.#scraps = Array.from({ length: SCRAPS }, (_, k) => {
      this.mesh.setColorAt(k, new Color(TINTS[k % TINTS.length]));
      const vectors = { from: new Vector3(), speed: new Vector3(), axis: new Vector3() };
      return { ...vectors, bornMs: Number.NEGATIVE_INFINITY, landS: 0, size: 0 };
    });
    this.#hide();
  }

  /** A burst at (x, z), at `ms` of the visit; the same one every time. */
  burst(kind: keyof typeof BURST, ms: number, x: number, z: number): void {
    const wide = kind === 'land' ? 12 : 3;
    for (let k = 0; k < BURST[kind]; k++) {
      const own = this.#next;
      this.#next = (own + 1) % SCRAPS;
      const scrap = this.#scraps[own];
      if (!scrap) continue;
      const roll = (salt: number) => hash2(Math.round(ms) + k * 31, salt, own);
      const angle = roll(1) * Math.PI * 2;
      const [out, up] = [35 + 95 * roll(2), 170 + 210 * roll(3)];
      const [fx, fz] = [x + Math.sin(angle) * wide, z + Math.cos(angle) * wide];
      scrap.bornMs = ms;
      scrap.from.set(fx, this.#heightAt(fx, fz) + 0.6, fz);
      scrap.speed.set(Math.sin(angle) * out, up, Math.cos(angle) * out);
      scrap.axis.set(roll(4) - 0.5, roll(5) - 0.5, roll(6) - 0.5).normalize();
      scrap.landS = (2 * up) / FALL;
      scrap.size = 0.7 + 1.3 * roll(7);
    }
  }

  /** Every frame of the visit, at `ms` of it. */
  update(ms: number): void {
    let lying = false;
    for (let k = 0; k < SCRAPS; k++) {
      const scrap = this.#scraps[k] as Scrap;
      const s = (ms - scrap.bornMs) / 1_000;
      const there = s >= 0 && s < scrap.landS + LIES_S;
      if (there) lying = true;
      this.#place(k, scrap, s, there);
    }
    if (!lying && !this.#lying) return;
    this.#lying = lying;
    this.mesh.visible = lying;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** The visit is over. */
  clear(): void {
    if (!this.#lying) return;
    for (const scrap of this.#scraps) scrap.bornMs = Number.NEGATIVE_INFINITY;
    this.#lying = false;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.dispose();
  }

  #place(k: number, { from, speed, axis, landS, size }: Scrap, s: number, there: boolean): void {
    const air = Math.min(s, landS);
    const left = there ? Math.min(1, (landS + LIES_S - s) / FADES_S) : 0;
    this.#at.copy(from);
    if (there) this.#at.addScaledVector(speed, air);
    if (there) this.#at.y -= (FALL * air * air) / 2;
    this.#turn.setFromAxisAngle(axis, there ? air * 21 : 0);
    this.#scale.setScalar(size * left);
    this.mesh.setMatrixAt(k, this.#matrix.compose(this.#at, this.#turn, this.#scale));
  }

  #hide(): void {
    this.#matrix.makeScale(0, 0, 0);
    for (let k = 0; k < SCRAPS; k++) this.mesh.setMatrixAt(k, this.#matrix);
    this.mesh.visible = false;
  }
}

/** A torn bit of leaf, about 3 mm long, a little folded. */
function scrapShape(): BufferGeometry {
  const points = [-1.6, 0, 0, -0.3, 0.35, -0.9, 0.2, 0, 0.8, 1.5, 0.2, 0.2, 0.7, 0.4, -0.7];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex([0, 2, 1, 1, 2, 4, 4, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}
