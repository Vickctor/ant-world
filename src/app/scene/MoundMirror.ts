import type { MoundInfo } from '@application/moundInfo';
import type { GardenGround } from '@domain/world/GardenGround';
import { MoundPelletsView } from '@view3d/garden/MoundPelletsView';
import type { ScanMaps } from '@view3d/gfx/realistic/ScanMaps';

/** Raised soil this deep (mm) takes the grass's place; grass is re-placed when that grows. */
const BARE_FROM_MM = 0.3;
/** The grass is re-placed when this many more samples went bare since the last time. */
const REGRASS_SAMPLES = 6;

/** What a mirrored change asks of the garden: nothing, a new ground, or new grass too. */
export const MOUND_SAME = 0;
const MOUND_GROUND = 1;
export const MOUND_GRASS = 2;

/**
 * The view's copy of the mound (M3-01b, ADR-0054): the port's `Mound` answers mirrored onto
 * the view's own ground, with the latest pellets drawn on it. Says when the drawn ground and
 * the grass must follow; the grass only when the bare mound spread noticeably, as placing it
 * again is the costly part.
 */
export class MoundMirror {
  readonly pellets: MoundPelletsView;
  /** The height samples the last change touched (M7-02); empty (i0 > i1) when none. */
  readonly changed = { i0: 0, j0: 0, i1: -1, j1: -1 };
  readonly #ground: GardenGround;
  #seen = -1;
  #bare = 0;

  constructor(ground: GardenGround, capacity: number, soil: ScanMaps) {
    this.#ground = ground;
    const heightAt = (x: number, z: number) => ground.terrain.heightAt(x, z);
    this.pellets = new MoundPelletsView(capacity, heightAt, soil);
  }

  /** Takes over `info` when it is new; returns `MOUND_SAME`, `MOUND_GROUND` or `MOUND_GRASS`. */
  apply(info: MoundInfo | null): number {
    const raise = this.#ground.terrain.raised;
    if (!info || !raise || info.side !== raise.side || info.version === this.#seen) {
      return MOUND_SAME;
    }
    this.#seen = info.version;
    const bare = this.#compare(info.heights, raise.heights, raise.side);
    raise.mirror(info.heights, info.recent, info.recentCount, info.version);
    this.pellets.sync(raise.recent, raise.recentCount);
    if (bare - this.#bare < REGRASS_SAMPLES && !(bare > 0 && this.#bare === 0)) {
      return MOUND_GROUND;
    }
    this.#bare = bare;
    return MOUND_GRASS;
  }

  dispose(): void {
    this.pellets.dispose();
  }

  /** Where `next` differs from `now` (into `changed`), and how many of its samples are bare. */
  #compare(next: Float32Array, now: Float32Array, side: number): number {
    const box = this.changed;
    box.i0 = side;
    box.j0 = side;
    box.i1 = -1;
    box.j1 = -1;
    let bare = 0;
    for (let k = 0; k < next.length; k++) {
      const mm = next[k] ?? 0;
      if (mm >= BARE_FROM_MM) bare++;
      if (mm === now[k]) continue;
      const i = k % side;
      const j = (k - i) / side;
      box.i0 = Math.min(box.i0, i);
      box.i1 = Math.max(box.i1, i);
      box.j0 = Math.min(box.j0, j);
      box.j1 = Math.max(box.j1, j);
    }
    return bare;
  }
}
