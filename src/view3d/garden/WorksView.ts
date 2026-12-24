import type { WorksInfo } from '@application/worksInfo';
import { copyHash } from '../assets/bakeCopies';
import { Group } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { type LumpLook, SoilLumps } from './SoilLumps';

/** A wall of soil: its middle line's radius (mm), its rows from the ground up and lumps in one. */
interface Wall {
  readonly look: LumpLook;
  readonly ringMm: number;
  readonly rows: readonly number[];
  readonly riseMm: number;
}

/** The mound's dry soil, as the roofs' (ADR-0146). */
const SOIL = { detail: 1, flatten: 0.8, spread: 0.25, color: 0x85765c } as const;
const RAMPART: Wall = {
  look: { ...SOIL, radiusMm: 2 },
  ringMm: 15,
  rows: [44, 44, 36],
  riseMm: 1.7,
};
const DEPOT: Wall = {
  look: { ...SOIL, radiusMm: 1.4 },
  ringMm: 8,
  rows: [34, 28],
  riseMm: 1.3,
};
const POINT_FLOATS = 3;

interface Shown {
  readonly lumps: SoilLumps;
  built: string;
}

/** The rampart round the entrance and the depots' low walls (M8-03, ADR-0147). */
export class WorksView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #entrance: { readonly x: number; readonly z: number };
  readonly #walls = new Map<string, Shown>();

  constructor(heightAt: HeightAt, entrance: { readonly x: number; readonly z: number }) {
    this.#heightAt = heightAt;
    this.#entrance = entrance;
    this.object.name = 'Earthworks';
  }

  sync(info: WorksInfo | null): void {
    const depots = info?.depots ?? [];
    for (const [key, { lumps }] of this.#walls) {
      if (key === 'rampart' ? info?.rampart != null : depots.some((d) => keyOf(d.slot) === key)) {
        continue;
      }
      this.#drop(lumps);
      this.#walls.delete(key);
    }
    if (info?.rampart != null) this.#build('rampart', RAMPART, this.#entrance, info.rampart);
    for (const depot of depots) this.#build(keyOf(depot.slot), DEPOT, depot, depot.built);
  }

  #build(key: string, wall: Wall, at: { x: number; z: number }, share: number): void {
    let shown = this.#walls.get(key);
    if (!shown) {
      shown = { lumps: new SoilLumps(key, wall.look), built: '' };
      this.#walls.set(key, shown);
      this.object.add(shown.lumps.object);
    }
    const all = wall.rows.reduce((sum, n) => sum + n, 0);
    const count = Math.floor(all * share);
    const built = `${count}:${at.x}:${at.z}`;
    if (built === shown.built) return;
    shown.built = built;
    const lumps = wallLumps(wall, at, count, this.#heightAt);
    shown.lumps.show(lumps, lumps.length / POINT_FLOATS);
  }

  #drop(lumps: SoilLumps): void {
    this.object.remove(lumps.object);
    lumps.dispose();
  }

  dispose(): void {
    for (const { lumps } of this.#walls.values()) this.#drop(lumps);
    this.#walls.clear();
  }
}

const keyOf = (slot: number) => `depot${slot}`;

/** The first `count` lumps of a round wall, row upon row (x, y, z … in mm). */
function wallLumps(
  { ringMm, rows, riseMm }: Wall,
  at: { x: number; z: number },
  count: number,
  heightAt: HeightAt,
): number[] {
  const lumps: number[] = [];
  let first = 0;
  rows.forEach((inRow, row) => {
    for (let k = 0; k < inRow && first + k < count; k++) {
      const seed = first + k;
      const angle = ((k + row / 2 + 0.6 * (copyHash(seed, 9) - 0.5)) / inRow) * Math.PI * 2;
      const r = ringMm + (copyHash(seed, 10) - 0.5) * riseMm * 1.5;
      const [x, z] = [at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r];
      lumps.push(x, heightAt(x, z) + (row + 0.3) * riseMm, z);
    }
    first += inRow;
  });
  return lumps;
}
