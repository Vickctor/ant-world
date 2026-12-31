import type { MoistureInfo } from '@application/SimulationPort';
import { FOREST_DETAIL } from '@content/forestDetail';
import type { WeatherKind } from '@domain/climate/Weather';
import type { GardenGround } from '@domain/world/GardenGround';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { Group } from '@view3d/gfx/three';
import type { LeafState } from '@view3d/scene/leafYear';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import type { Home } from '../life/homes';
import { FallingThings } from './FallingThings';
import { wetness } from './fallShares';
import { GossamerView, gossamerShown } from './GossamerView';

/** How strong the clouds' shadows are on the ground in each weather, 0 … 1. */
const CLOUDS: Readonly<Record<WeatherKind, number>> = {
  clear: 0.75,
  overcast: 0,
  rain: 0,
  drought: 0.25,
  heat: 0.35,
  snow: 0,
};
/** They come and go this slowly (s). */
const CLOUDS_S = 5;

/** What moves in the forest's air (MV-03): the falling things, the gossamer, and the clouds. */
export class ForestAir {
  readonly object = new Group();
  readonly #falling: FallingThings;
  readonly #gossamer: GossamerView;
  readonly #times = {
    weather: null as WeatherKind | null,
    ...{ dew: 0, wet: 0, yearDay: 190 },
    leaves: { turned: 0, fallen: 0 } as LeafState,
  };
  #moistureSeen = -1;
  #clouds = 0;

  constructor(
    ground: GardenGround,
    heightAt: (x: number, z: number) => number,
    blossoms: readonly Home[],
    veil: GroundVeil | null,
  ) {
    this.object.name = 'ForestAir';
    const { crownRadii } = FOREST_DETAIL.canopy;
    const trunks = [...(ground.forest?.trunks ?? []), ...(ground.outer?.layout.trees ?? [])];
    const oaks = trunks
      .filter(({ species }) => species === 'oak')
      .map(({ x, z, radiusMm }) => ({ x, z, reachMm: radiusMm * crownRadii }));
    this.#falling = new FallingThings({ heightAt, oaks, blossoms }, veil);
    this.#gossamer = new GossamerView(blossoms);
    this.object.add(this.#falling.object, this.#gossamer.object);
  }

  /** How wet the ground is, 0 … 1. */
  get wet(): number {
    return this.#times.wet;
  }

  /** How strong the clouds' shadows are now, 0 … 1. */
  get clouds(): number {
    return this.#clouds;
  }

  setWeather(weather: WeatherKind | null, moisture: MoistureInfo | null): void {
    this.#times.weather = weather;
    if (!moisture || moisture.version === this.#moistureSeen) return;
    this.#moistureSeen = moisture.version;
    this.#times.wet = wetness(moisture.surface);
  }

  setDew(dew: number): void {
    this.#times.dew = dew;
  }

  setSeason(yearDay: number, leaves: LeafState): void {
    this.#times.yearDay = yearDay;
    this.#times.leaves = leaves;
  }

  /** Once per frame, on the wind's clock and strength; `sun` 0 … 1. */
  update(
    dt: number,
    wind: { readonly seconds: number; readonly wind: number },
    sun: number,
    focus: ViewFocus | null,
    calm: boolean,
  ): void {
    const { weather, yearDay, dew } = this.#times;
    this.#clouds += (CLOUDS[weather ?? 'clear'] - this.#clouds) * Math.min(1, dt / CLOUDS_S);
    this.#falling.update(dt, this.#times, wind.wind, focus, calm);
    const pours = weather === 'rain' || weather === 'snow';
    this.#gossamer.update(wind.seconds, wind.wind, gossamerShown(yearDay, dew, sun, pours));
  }

  dispose(): void {
    this.#falling.dispose();
    this.#gossamer.dispose();
  }
}
