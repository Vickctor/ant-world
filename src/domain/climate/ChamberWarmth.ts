import type { AirOf, SoilOf } from '../time/Season';
import { serves, type Zone } from '../world/Zone';
import type { WeatherKind } from './Weather';

/** The deep chamber (M5-04): how much warmer the warmest chamber is below `belowC`. */
export interface DeepChamber {
  readonly belowC: number;
  warmerC(): number;
}

const NO_DEEP_CHAMBER: DeepChamber = { belowC: 0, warmerC: () => 0 };

/** Where the nest's chambers lie: the voxel row of the surface and a voxel's size. */
export interface WarmthLayout {
  readonly topVoxel: number;
  readonly voxelMm: number;
}

/**
 * The temperature of the nest's chambers and of the air outside now (M4-02, ADR-0080): the
 * soil's at each zone's depth (`SoilOf`). Read again only when the time, the weather or the
 * chambers changed, so the rules and the work can ask it as often as they like; a function of
 * the garden's time, so nothing is saved, and live and away agree.
 */
export class ChamberWarmth {
  readonly #zones: readonly Zone[];
  readonly #layout: WarmthLayout;
  readonly #soil: SoilOf & AirOf;
  #zoneC = new Float64Array(0);
  #readAt = Number.NaN;
  #weather: WeatherKind | null = null;
  #airC = Number.NaN;
  #warmest = -1;
  #winterZone = -1;
  #winterC = Number.NaN;
  readonly #deep: DeepChamber;
  #deepC = 0;

  /**
   * `zones`: the nest's zones by id, the same array as chambers are dug. `deep`: how much
   * warmer the warmest chamber is in the cold (M5-04, the deep chamber), asked at each read.
   */
  constructor(
    zones: readonly Zone[],
    layout: WarmthLayout,
    soil: SoilOf & AirOf,
    deep: DeepChamber = NO_DEEP_CHAMBER,
  ) {
    this.#zones = zones;
    this.#layout = layout;
    this.#soil = soil;
    this.#deep = deep;
  }

  /** Brings the temperatures to `worldMs` in `weather`. */
  read(worldMs: number, weather: WeatherKind): this {
    const zones = this.#zones;
    const deepC = this.#deep.warmerC();
    if (
      worldMs === this.#readAt &&
      weather === this.#weather &&
      deepC === this.#deepC &&
      zones.length === this.#zoneC.length
    ) {
      return this;
    }
    this.#readAt = worldMs;
    this.#deepC = deepC;
    this.#weather = weather;
    if (this.#zoneC.length !== zones.length) this.#zoneC = new Float64Array(zones.length);
    this.#airC = this.#soil.airAt(worldMs, weather);
    this.#warmest = -1;
    let warmest = Number.NEGATIVE_INFINITY;
    for (const zone of zones) {
      const c = this.#soil.soilAt(this.depthMm(zone), worldMs, weather);
      this.#zoneC[zone.id] = c;
      if (c > warmest) {
        warmest = c;
        this.#warmest = zone.id;
      }
    }
    this.#warmDeepest(deepC);
    this.#readSeason(worldMs);
    return this;
  }

  /** In the cold, the deep chamber keeps the warmest chamber `deepC` warmer (M5-04). */
  #warmDeepest(deepC: number): void {
    const at = this.#warmest;
    const c = this.#zoneC[at];
    if (deepC > 0 && c !== undefined && c < this.#deep.belowC) this.#zoneC[at] = c + deepC;
  }

  /**
   * The season's warmest soil of the chambers, and the chamber the colony winters in (M4-02b):
   * the warmer of its wintering chambers, or without one the warmest chamber.
   */
  #readSeason(worldMs: number): void {
    this.#winterZone = -1;
    this.#winterC = Number.NEGATIVE_INFINITY;
    let wintering = Number.NEGATIVE_INFINITY;
    let warmest = -1;
    for (const zone of this.#zones) {
      // Nobody winters among the waste (M8-24).
      if (zone.purpose === 'waste') continue;
      const c = this.#soil.seasonSoilAt(this.depthMm(zone), worldMs);
      if (c > this.#winterC) {
        this.#winterC = c;
        warmest = zone.id;
      }
      if (serves(zone, 'wintering') && c > wintering) {
        wintering = c;
        this.#winterZone = zone.id;
      }
    }
    if (this.#winterZone < 0) this.#winterZone = warmest;
    if (warmest < 0) this.#winterC = Number.NaN;
  }

  /** Each zone's temperature (°C), by Zone.id. */
  get zoneC(): Float64Array {
    return this.#zoneC;
  }

  /** The air by the ground (°C). */
  get airC(): number {
    return this.#airC;
  }

  /** The warmest chamber's Zone.id, or −1 without chambers. */
  get warmestZone(): number {
    return this.#warmest;
  }

  /** The warmest chamber's temperature (°C); the air's without chambers. */
  get warmestC(): number {
    return this.#warmest < 0 ? this.#airC : (this.#zoneC[this.#warmest] ?? this.#airC);
  }

  /**
   * The chamber the colony winters in (M4-02b): the warmer of its wintering chambers, or the
   * one the season keeps warmest (in winter the deepest). Without the day's wave and the
   * weather, so it changes only with the season and the digging; −1 without chambers.
   */
  get winterZone(): number {
    return this.#winterZone;
  }

  /** The season's soil of the warmest chamber (°C): the colony winters below 10; NaN without. */
  get winterC(): number {
    return this.#winterC;
  }

  /** How deep `zone`'s centre lies (mm). */
  depthMm(zone: Pick<Zone, 'y'>): number {
    return Math.max(0, (this.#layout.topVoxel - zone.y) * this.#layout.voxelMm);
  }
}
