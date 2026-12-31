import { FOOD_WEB_BALANCE } from '@content/balance/sightings';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { bushCricketShape } from '../forest/life/groundShapes';
import type { Glimpses } from '../watch/Glimpses';
import { PreyShown } from './PreyShown';

const { firstS, everyS, sitsS, besideMm, leapsMm, archMm, airS } = FOOD_WEB_BALANCE.cricket;

/** Where a cricket is at `s` seconds of its call: how far out from its seat (0 … 1), and how high. */
export function leapAt(s: number): { readonly out: number; readonly highMm: number } | null {
  if (s < 0 || s >= airS + sitsS + airS) return null;
  const leaps = s < airS ? 1 - s / airS : (s - airS - sitsS) / airS;
  const out = Math.max(0, leaps);
  return { out, highMm: 4 * archMm * out * (1 - out) };
}

/**
 * A bush cricket leaps into the grass by the toad or the robin, sits there, and is off with a great
 * leap as soon as it sees who it has sat down by (MV-06). Only to be looked at.
 */
export class CricketEscape {
  readonly #cricket: PreyShown;
  readonly #heightAt: (x: number, z: number) => number;
  #hereS = 0;
  /** Which call it is at, and where the big one was as it began. */
  #call = -1;
  readonly #by = { x: 0, z: 0 };
  /** It leaps away now: worth a look. */
  #flees = false;

  constructor(heightAt: (x: number, z: number) => number, veil: GroundVeil) {
    this.#heightAt = heightAt;
    this.#cricket = new PreyShown(bushCricketShape(), veil, 0.5);
  }

  get object(): PreyShown['object'] {
    return this.#cricket.object;
  }

  /** Once per frame; `big`: where the toad or the robin is, null with none or one on its way. */
  update(dt: number, big: { readonly x: number; readonly z: number } | null): void {
    this.#hereS = big ? this.#hereS + dt : 0;
    const s = this.#hereS - firstS;
    const call = Math.floor(s / everyS);
    const leap = big && s >= 0 ? leapAt(s - call * everyS) : null;
    this.#flees = leap !== null && s - call * everyS > airS + sitsS - 0.3;
    if (!big || !leap) {
      this.#cricket.hide();
      this.#call = -1;
      return;
    }
    // The robin hops on meanwhile.
    if (call !== this.#call) {
      this.#call = call;
      this.#by.x = big.x;
      this.#by.z = big.z;
    }
    // Every time from another side, and off to yet another.
    const side = call * 2.4 + 0.8;
    const way = side + (this.#flees ? 0.5 : -0.6);
    const mm = leap.out * leapsMm;
    const x = this.#by.x + Math.cos(side) * besideMm + Math.cos(way) * mm;
    const z = this.#by.z + Math.sin(side) * besideMm + Math.sin(way) * mm;
    const yaw = this.#flees || leap.out === 0 ? way : way + Math.PI;
    this.#cricket.lay(x, this.#heightAt(x, z) + leap.highMm, z, yaw, 1.1);
  }

  glimpse(into: Glimpses): void {
    const { x, y, z } = this.#cricket.at;
    if (this.#flees) into.add('cricketEscape', x, y, z);
    if (this.#cricket.visible) into.add('bushCricket', x, y, z);
  }

  dispose(): void {
    this.#cricket.dispose();
  }
}
