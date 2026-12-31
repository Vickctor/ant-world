import type { WebInfo } from '@application/webInfo';
import { FOOD_WEB_BALANCE } from '@content/balance/sightings';
import type { WebView } from '@view3d/garden/WebView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { smoothstep } from '@view3d/shapes/noise';
import { butterflyShape } from '../forest/life/critterShapes';
import type { Glimpses } from '../watch/Glimpses';
import { PreyShown } from './PreyShown';

const { firstS, everyS, strugglesS, hangsS } = FOOD_WEB_BALANCE.moth;
/** It comes, and gets away, in so long (s), over so far and so high (mm). */
const FLIES_S = 1.6;
const FROM = { outMm: 260, upMm: 170 } as const;
const BEATS = 38;
/** A small brown moth, and what is left of it in the silk. */
const SIZE = 0.45;
const BROWN = [0.3, 0.22, 0.14] as const;
const SILK = [0.62, 0.62, 0.6] as const;

/** What the moth does `s` seconds after it was first seen; null while there is none. */
export function mothAt(s: number, escapes: boolean) {
  if (s < 0) return null;
  const lastsS = FLIES_S + strugglesS + (escapes ? FLIES_S : hangsS);
  if (s >= lastsS) return null;
  const caughtS = s - FLIES_S;
  const off = escapes ? smoothstep(strugglesS, strugglesS + FLIES_S, caughtS) : 0;
  const wrapped = escapes ? 0 : smoothstep(strugglesS - 1.5, strugglesS + 2, caughtS);
  return { away: caughtS < 0 ? smoothstep(0, -FLIES_S, caughtS) : off, wrapped, caughtS };
}

/**
 * A moth flies into the cobweb spider's web (MV-06): it beats about, and either gets away with
 * its loose scales left on the silk, or the spider comes and wraps it. Only to be looked at.
 */
export class WebCatch {
  readonly #moth: PreyShown;
  readonly #view: Pick<WebView, 'sendSpider'>;
  readonly #heightAt: (x: number, z: number) => number;
  #web: WebInfo | null = null;
  #hereS = 0;
  #hangs = false;

  constructor(
    view: Pick<WebView, 'sendSpider'>,
    heightAt: (x: number, z: number) => number,
    veil: GroundVeil,
  ) {
    this.#view = view;
    this.#heightAt = heightAt;
    this.#moth = new PreyShown(butterflyShape(), veil, 0.8);
  }

  get object(): PreyShown['object'] {
    return this.#moth.object;
  }

  /** A few times a second: the web that is there now. */
  sync(web: WebInfo | null): void {
    if (web?.id !== this.#web?.id) this.#hereS = 0;
    this.#web = web;
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number): void {
    const web = this.#web;
    this.#hereS += dt;
    const s = this.#hereS - firstS;
    const call = Math.floor(s / everyS);
    const moth = web ? mothAt(s - call * everyS, call % 2 === 1) : null;
    this.#hangs = moth !== null && moth.caughtS > 0 && moth.away < 0.1;
    if (!web || !moth) {
      this.#moth.hide();
      this.#view.sendSpider(0, 0, 0);
      return;
    }
    const turn = web.id * 1.3 + call * 2.1;
    const [ox, oz] = [Math.cos(turn) * web.radiusMm * 0.45, Math.sin(turn) * web.radiusMm * 0.45];
    const { away, wrapped, caughtS } = moth;
    const alive = 1 - wrapped;
    const shakes = alive * (1 - away) * 1.4;
    const x =
      web.x + ox + Math.cos(turn + 0.5) * FROM.outMm * away + shakes * Math.sin(caughtS * 27);
    const z =
      web.z + oz + Math.sin(turn + 0.5) * FROM.outMm * away + shakes * Math.sin(caughtS * 21);
    const wings = 0.5 + (0.1 + 0.7 * alive) * Math.sin(caughtS * BEATS) * alive + 0.4 * wrapped;
    const y = this.#heightAt(x, z) + 12 + FROM.upMm * away;
    this.#moth.tint(wrapped > 0.6 ? SILK : BROWN);
    this.#moth.lay(
      x,
      y,
      z,
      turn + 0.4 * shakes * Math.sin(caughtS * 9),
      SIZE * (1 - 0.35 * wrapped),
      wings,
    );
    // Back to its place in the middle once the moth is wrapped.
    this.#view.sendSpider(
      ox,
      oz,
      wrapped * (1 - smoothstep(strugglesS + 9, strugglesS + 13, caughtS)),
    );
  }

  glimpse(into: Glimpses): void {
    const { x, y, z } = this.#moth.at;
    if (this.#hangs) into.add('webCatch', x, y, z);
  }

  dispose(): void {
    this.#moth.dispose();
  }
}
