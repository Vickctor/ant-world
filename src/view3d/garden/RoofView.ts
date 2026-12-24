import type { TrailsInfo } from '@application/gardenInfo';
import { Group } from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { roofLumps } from './roofLumps';
import { SoilLumps } from './SoilLumps';

/** The mound's dry soil, a few pellets a lump. */
const LOOK = { radiusMm: 1.3, detail: 1, flatten: 0.8, spread: 0.25, color: 0x85765c } as const;
/** It is drawn anew this many times while it is built. */
const STAGES = 25;
const POINT_FLOATS = 3;

interface Shown {
  readonly lumps: SoilLumps;
  built: string;
}

/**
 * The roofs of soil over the covered trails (M8-02, ADR-0146): a low arch from the entrance on,
 * as far as the builders have come. One draw call for each.
 */
export class RoofView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #roofs = new Map<number, Shown>();

  constructor(heightAt: HeightAt) {
    this.#heightAt = heightAt;
    this.object.name = 'TrailRoofs';
  }

  sync(info: TrailsInfo | null): void {
    const trails = info?.trails ?? [];
    for (const [slot, { lumps }] of this.#roofs) {
      if (trails.some((trail) => trail.slot === slot && trail.roof !== null)) continue;
      this.#drop(lumps);
      this.#roofs.delete(slot);
    }
    for (const { slot, roof, points } of trails) if (roof !== null) this.#build(slot, points, roof);
  }

  #build(slot: number, points: readonly number[], roof: number): void {
    let shown = this.#roofs.get(slot);
    if (!shown) {
      shown = { lumps: new SoilLumps(`TrailRoof${slot}`, LOOK), built: '' };
      this.#roofs.set(slot, shown);
      this.object.add(shown.lumps.object);
    }
    const stage = Math.floor(roof * STAGES);
    const key = `${stage}:${points.join()}`;
    if (key === shown.built) return;
    shown.built = key;
    const lumps = roofLumps(points, stage / STAGES, this.#heightAt);
    shown.lumps.show(lumps, lumps.length / POINT_FLOATS);
  }

  #drop(lumps: SoilLumps): void {
    this.object.remove(lumps.object);
    lumps.dispose();
  }

  dispose(): void {
    for (const { lumps } of this.#roofs.values()) this.#drop(lumps);
    this.#roofs.clear();
  }
}
