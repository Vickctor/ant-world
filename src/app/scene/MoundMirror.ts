import type { MoundInfo } from '@application/moundInfo';
import type { GardenGround } from '@domain/world/GardenGround';
import { MoundPelletsView } from '@view3d/garden/MoundPelletsView';

/** Raised soil this deep (mm) takes the grass's place; grass is re-placed when that grows. */
const BARE_FROM_MM = 0.3;
/** The grass is re-placed when this many more samples went bare since the last time. */
const REGRASS_SAMPLES = 6;

/** What a mirrored change asks of the garden: nothing, a new ground, or new grass too. */
export const MOUND_SAME = 0;
export const MOUND_GROUND = 1;
export const MOUND_GRASS = 2;

/**
 * The view's copy of the mound (M3-01b, ADR-0054): the port's `Mound` answers mirrored onto
 * the view's own ground, with the latest pellets drawn on it. Says when the drawn ground and
 * the grass must follow; the grass only when the bare mound spread noticeably, as placing it
 * again is the costly part.
 */
export class MoundMirror {
  readonly pellets: MoundPelletsView;
  readonly #ground: GardenGround;
  #seen = -1;
  #bare = 0;

  constructor(ground: GardenGround, capacity: number) {
    this.#ground = ground;
    this.pellets = new MoundPelletsView(capacity, (x, z) => ground.terrain.heightAt(x, z));
  }

  /** Takes over `info` when it is new; returns `MOUND_SAME`, `MOUND_GROUND` or `MOUND_GRASS`. */
  apply(info: MoundInfo | null): number {
    const raise = this.#ground.terrain.raised;
    if (!info || !raise || info.side !== raise.side || info.version === this.#seen) {
      return MOUND_SAME;
    }
    this.#seen = info.version;
    raise.mirror(info.heights, info.recent, info.recentCount, info.version);
    this.pellets.sync(raise.recent, raise.recentCount);
    let bare = 0;
    for (const mm of raise.heights) if (mm >= BARE_FROM_MM) bare++;
    if (bare - this.#bare < REGRASS_SAMPLES && !(bare > 0 && this.#bare === 0)) {
      return MOUND_GROUND;
    }
    this.#bare = bare;
    return MOUND_GRASS;
  }

  dispose(): void {
    this.pellets.dispose();
  }
}
