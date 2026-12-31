import { type CritterKind, TRAITS } from './critterKinds';
import type { Home } from './homes';
import type { LeapState } from './leaps';
import { noise } from './noise';

/** A blossom flyer visits the blossoms this near its own (mm). */
const VISIT_MM = 420;
/** Startled once, it does not mind the next one for so long (s). */
const BOLD_S = 5;

/** One of the forest's small animals, or a few that keep together. */
export interface Critter extends LeapState {
  readonly kind: CritterKind;
  readonly region: number;
  readonly home: Home;
  /** The blossoms it visits, its own first. */
  readonly stops: readonly Home[];
  /** It is about while its kind's share is at least this. */
  readonly own: number;
  /** 0 away … 1 here. */
  here: number;
  leaving: boolean;
  /** Startled (M9-08, MV-03): it keeps still, or is off, this much longer (s). */
  startledS: number;
  /** How long it has kept still so far (s): its way goes on from there. */
  lostS: number;
}

/** Those of `kind` that live at `homes`, the same ones every time; `salt`: the kind's own. */
export function crittersAt(
  kind: CritterKind,
  salt: number,
  region: number,
  homes: readonly Home[],
): Critter[] {
  const { livedIn, blossoms } = TRAITS[kind];
  const own = blossoms ? homes.filter(({ seed }) => isAmong(noise(seed, 9), blossoms)) : homes;
  return own
    .filter(({ seed }) => noise(seed, salt) < livedIn)
    .map((home) => {
      const near = ({ x, z }: Home) => Math.hypot(x - home.x, z - home.z) < VISIT_MM;
      return {
        ...{ kind, region, home },
        stops: blossoms ? [home, ...own.filter(near)] : [home],
        own: 0.05 + 0.95 * noise(home.seed, salt + 1),
        ...{ here: 0, leaving: false, startledS: -BOLD_S, lostS: 0 },
        ...{ leap: Math.floor(noise(home.seed, salt + 2) * 50), sinceS: 3 },
      };
    });
}

function isAmong(number: number, [from, to]: readonly [number, number]): boolean {
  return number >= from && number < to;
}

/** Something touched it, or came by: leapers are off, flyers fly up, the others keep still. */
export function startle(critter: Critter, touched: boolean): void {
  if (!touched && critter.startledS > -BOLD_S) return;
  critter.startledS = TRAITS[critter.kind].startledS;
  if (TRAITS[critter.kind].way !== 'leaps') return;
  critter.leap++;
  critter.sinceS = 0;
}

/** Whether it has flown off. */
export function isOff({ kind, startledS }: Critter): boolean {
  const { way } = TRAITS[kind];
  return startledS > 0 && (way === 'blossoms' || way === 'air');
}

/** It gets over what startled it, in `dt` seconds. */
export function calmDown(critter: Critter, dt: number): void {
  if (critter.startledS > 0 && TRAITS[critter.kind].way === 'foot') critter.lostS += dt;
  critter.startledS = Math.max(-BOLD_S, critter.startledS - dt);
}
