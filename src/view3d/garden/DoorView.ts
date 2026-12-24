import type { SecondEntranceInfo } from '@application/worksInfo';
import { copyHash } from '../assets/bakeCopies';
import { CircleGeometry, Color, Group, Mesh, MeshStandardNodeMaterial } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { SoilLumps } from './SoilLumps';
import { SoilPlug } from './SoilPlug';

const HOLE_MM = 5;
const HOLE_COLOR = 0x140e09;
/** The hole's dark lies this far over the ground (mm): the ground itself has no hole there. */
const LIFT_MM = 0.35;
const RIM = { radiusMm: 1.5, detail: 1, flatten: 0.75, spread: 0.3, color: 0x85765c } as const;
/** The rim's rows of lumps: how many, and how far from the hole's middle (mm). */
const ROWS: readonly (readonly [count: number, ringMm: number])[] = [
  [26, 5.8],
  [30, 7.8],
];
const PLUG = { radiusMm: 5.6, heightMm: 2.2 } as const;

/** The nest's second way out in the garden (M8-04, ADR-0148): a dark hole in a rim of soil. */
export class DoorView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  #hole: Mesh | null = null;
  #rim: SoilLumps | null = null;
  #plug: SoilPlug | null = null;
  #lies = '';

  constructor(heightAt: HeightAt) {
    this.#heightAt = heightAt;
    this.object.name = 'SecondEntrance';
  }

  sync(door: SecondEntranceInfo | null): void {
    if (!door) return;
    const { x, z, filled } = door;
    // The soil the diggers drop round it raises the ground there.
    const lies = [0, 1, 2, 3].map((k) => this.#heightAt(...around(x, z, 8, k / 4)).toFixed(1));
    const key = `${x}:${z}:${lies.join(':')}`;
    if (key !== this.#lies) {
      this.#lies = key;
      this.#build(x, z);
    }
    this.#plug?.set(filled);
  }

  #build(x: number, z: number): void {
    this.dispose();
    const ground = this.#heightAt(x, z);
    const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
    material.color = new Color(HOLE_COLOR);
    this.#hole = new Mesh(new CircleGeometry(HOLE_MM, 24).rotateX(-Math.PI / 2), material);
    this.#hole.position.set(x, ground + LIFT_MM, z);
    this.#rim = new SoilLumps('SecondEntranceRim', RIM);
    const lumps: number[] = [];
    for (const [count, ringMm] of ROWS) {
      for (let k = 0; k < count; k++) {
        const wide = ringMm + copyHash(k, 10) - 0.5;
        const [px, pz] = around(x, z, wide, (k + 0.5 * copyHash(k, 9)) / count);
        lumps.push(px, this.#heightAt(px, pz) + 0.4, pz);
      }
    }
    this.#rim.show(lumps, lumps.length / 3);
    this.#plug = new SoilPlug({ x, y: ground, z, ...PLUG });
    this.object.add(this.#hole, this.#rim.object, this.#plug.object);
  }

  dispose(): void {
    this.object.clear();
    this.#hole?.geometry.dispose();
    (this.#hole?.material as MeshStandardNodeMaterial | undefined)?.dispose();
    this.#rim?.dispose();
    this.#plug?.dispose();
  }
}

/** The point `turn` (0 … 1) of the way round (x, z), `r` mm from it. */
function around(x: number, z: number, r: number, turn: number): [number, number] {
  const angle = turn * Math.PI * 2;
  return [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
}
