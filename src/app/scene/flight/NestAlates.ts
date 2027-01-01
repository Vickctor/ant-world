import type { AlatesInfo } from '@application/flightInfo';
import type { BroodInfo } from '@application/SimulationPort';
import { BROOD_BALANCE } from '@content/balance/brood';
import { FLIGHT_BALANCE } from '@content/balance/flight';
import { copyHash } from '@view3d/assets/bakeCopies';
import type { BroodLayout } from '@view3d/nest/BroodView';
import { AlateCrowd } from './AlateCrowd';

/** From this share of their growth on they lie as pupae. */
const PUPA_FROM = 0.5;
/** They stand in two rows along the floor, a body's length apart (mm), clear of the walls. */
const PLACE_MM = 9.5;
const ROWS_MM = [-2.4, 2.4] as const;
const FLOOR_SHARE = 0.72;
/** How far apart the egg and the pupa heaps' middles are, in the chamber's half widths. */
const PILES_APART = BROOD_BALANCE.pileAt.pupa - BROOD_BALANCE.pileAt.egg;
const NO_BROOD: BroodInfo['cohorts'] = [];

/** The winged ants waiting in the brood chambers for their day (M6-01), among the young. */
export class NestAlates {
  readonly #crowd = new AlateCrowd(FLIGHT_BALANCE.brood.most, null);
  #shown = '';

  get object(): AlateCrowd['object'] {
    return this.#crowd.object;
  }

  /** `zones`: the chambers they may wait in. Those there is no room for are out of sight. */
  sync(alates: AlatesInfo | null, layout: BroodLayout, zones: readonly number[]): void {
    const ready = alates && alates.grown >= 1 ? alates : null;
    const key = ready ? `${ready.queens}|${ready.males}|${zones.join()}` : '';
    if (key === this.#shown) return;
    this.#shown = key;
    this.#crowd.clear();
    if (ready) this.#settle(ready, layout, zones);
    this.#crowd.flush();
  }

  /** The chambers fill in turn, each from its middle, queens and males mixed. */
  #settle({ queens, males }: AlatesInfo, layout: BroodLayout, zones: readonly number[]): void {
    const all = queens + males;
    let k = 0;
    for (const chamber of layout.chambers) {
      if (!zones.includes(chamber.zone)) continue;
      const { egg, pupa } = chamber.piles;
      const half = ((pupa.x - egg.x) / PILES_APART) * FLOOR_SHARE;
      const places = Math.max(1, Math.floor((half * 2) / PLACE_MM));
      for (let place = 0; place < places * ROWS_MM.length && k < all; place++, k++) {
        const along = (Math.floor(place / 2) + 0.5) / places;
        const x = (egg.x + pupa.x) / 2 + (along * 2 - 1) * half + (place % 2) * 2;
        const queen = Math.floor(((k + 1) * queens) / all) > Math.floor((k * queens) / all);
        const z = egg.z + (ROWS_MM[place % 2] ?? 0);
        const yaw = (copyHash(k, 11) < 0.5 ? 0 : Math.PI) + (copyHash(k, 13) - 0.5) * 0.7;
        this.#crowd.stand(queen ? 'queen' : 'male', x, chamber.floorAt(x), z, yaw, k);
      }
    }
  }

  dispose(): void {
    this.#crowd.dispose();
  }
}

/** The colony's young with the winged ants' among them: bigger larvae, then bigger cocoons. */
export function withAlates(
  brood: BroodInfo | null,
  alates: AlatesInfo | null,
  zones: readonly number[],
): BroodInfo | null {
  if (!alates || alates.grown >= 1 || zones.length === 0) return brood;
  const { queens, males, grown } = alates;
  const pupa = grown >= PUPA_FROM;
  const stage = pupa ? ('pupa' as const) : ('larva' as const);
  const progress = pupa ? 0 : grown / PUPA_FROM;
  const shared = { stage, progress, zone: zones[0] ?? 0 };
  const cohorts = [
    ...(brood?.cohorts ?? NO_BROOD),
    { ...shared, count: queens, soldier: true },
    { ...shared, count: males, soldier: false },
  ];
  return { ...(brood as BroodInfo), cohorts };
}
