import type { GroundInfo, GroundsInfo } from '../groundsInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export type GroundLevel = 'rich' | 'fair' | 'poor';

/** An area the colony knows, for the player's map of the foraging grounds (MJ-01). */
export interface GroundCell {
  readonly area: number;
  readonly level: GroundLevel;
  /** Its richness against the ground round the nest when rested (percent). */
  readonly percent: number;
  /** From the nest to its middle (cm); 0 at home. */
  readonly distanceCm: number;
}

export interface GroundsViewModel {
  readonly available: boolean;
  /** Areas along one side of the map: as far round the nest as the colony has been. */
  readonly side: number;
  readonly home: number;
  readonly chosen: number;
  /** The map's areas, row by row; null where no ant has been. */
  readonly cells: readonly (GroundCell | null)[];
  /** The gatherers' area is poor, and a clearly better one is known. */
  readonly moveOn: boolean;
}

/** Where an area counts as rich or poor (content/balance/grounds.ts). */
export interface GroundsLook {
  readonly richFrom: number;
  readonly poorBelow: number;
}

const NOTHING: GroundsViewModel = {
  available: false,
  side: 0,
  home: 0,
  chosen: 0,
  cells: [],
  moveOn: false,
};

/** The foraging grounds on screen (MJ-01, ADR-0143): the known areas, and sending the gatherers. */
export class GroundsPresenter extends Presenter<GroundsViewModel> {
  readonly #port: SimulationPort;
  readonly #look: GroundsLook;

  constructor(port: SimulationPort, look: GroundsLook) {
    super(NOTHING);
    this.#port = port;
    this.#look = look;
  }

  /** The gatherers go to `area` from now on. */
  choose(area: number): void {
    const home = this.#port.query({ type: 'Grounds' })?.home;
    this.#port.send({ type: 'ChooseGrounds', area: area === home ? null : area });
  }

  protected compute(): GroundsViewModel {
    const info = this.#port.query({ type: 'Grounds' });
    if (!info) return NOTHING;
    const { home, chosen } = info;
    const reach = reachOf(info);
    const cells = info.areas
      .filter((ground) => stepsFromHome(ground, info.areaMm) <= reach)
      .map((ground) => (ground.known ? this.#cell(ground) : null));
    const side = 2 * reach + 1;
    return { available: true, side, home, chosen, cells, moveOn: this.#moveOn(info) };
  }

  #cell({ area, x, z, richness }: GroundInfo): GroundCell {
    return {
      area,
      level: this.#levelOf(richness),
      percent: Math.round(richness * 100),
      distanceCm: Math.round(Math.hypot(x, z) / 10),
    };
  }

  #levelOf(richness: number): GroundLevel {
    if (richness >= this.#look.richFrom) return 'rich';
    return richness < this.#look.poorBelow ? 'poor' : 'fair';
  }

  #moveOn({ areas, chosen }: GroundsInfo): boolean {
    if ((areas[chosen]?.richness ?? 1) >= this.#look.poorBelow) return false;
    return areas.some(({ known, richness }) => known && richness >= this.#look.richFrom);
  }
}

/** How many areas from the nest's an area is, along the farther side. */
function stepsFromHome({ x, z }: GroundInfo, areaMm: number): number {
  return Math.round(Math.max(Math.abs(x), Math.abs(z)) / areaMm);
}

/** The areas round the nest's within which every known one lies; one at least. */
function reachOf({ areas, areaMm }: GroundsInfo): number {
  let reach = 1;
  for (const ground of areas) {
    if (ground.known) reach = Math.max(reach, stepsFromHome(ground, areaMm));
  }
  return reach;
}
