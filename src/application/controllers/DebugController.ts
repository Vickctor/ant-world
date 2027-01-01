import { SEASON_BALANCE } from '@content/balance/seasons';
import type { AmbushKind } from '@domain/ambush/Ambush';
import type { WeatherKind } from '@domain/climate/Weather';
import type { BroodStage } from '@domain/colony/Brood';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { RoamKind } from '@domain/roam/RoamVisit';
import type { SpellKind } from '@domain/story/WinterSpell';
import type { GamePhase } from '@domain/time/GamePhase';
import { DAYS_PER_YEAR, type Season } from '@domain/time/Season';
import type { FoodKind } from '@domain/world/FoodItem';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { SaveService } from '../SaveService';
import type { SimulationPort } from '../SimulationPort';

/** The debug panel's times of day (M1-12); null: the real one. */
export const TIME_OF_DAY_PRESETS = ['dawn', 'morning', 'noon', 'dusk', 'midnight'] as const;
export type TimeOfDayPreset = (typeof TIME_OF_DAY_PRESETS)[number];

const MINUTES_PER_DAY = 1_440;
/** The debug panel's season buttons go to the middle of the season, its coldest or warmest. */
const MID_SEASON_DAYS = 45;

/** Debug panel actions. Model changes go through commands; loop controls act on the loop. */
export class DebugController {
  readonly #port: SimulationPort;
  readonly #loop: GameLoop;
  readonly #saves: SaveService | null;

  readonly #morningAfterSunriseMin: number;

  constructor(
    port: SimulationPort,
    loop: GameLoop,
    saves: SaveService | null = null,
    morningAfterSunriseMin = 0,
  ) {
    this.#port = port;
    this.#loop = loop;
    this.#saves = saves;
    this.#morningAfterSunriseMin = morningAfterSunriseMin;
  }

  /**
   * Holds the garden's time of day (M1-12) at sunrise, a morning hour, noon, sunset or
   * midnight of today; null lets the real time of day back.
   */
  setTimeOfDay(preset: TimeOfDayPreset | null): void {
    const day = this.#port.query({ type: 'Day' });
    if (!day) return;
    let minute: number | null = null;
    if (preset === 'dawn') minute = day.sunriseMin;
    else if (preset === 'morning') minute = day.sunriseMin + this.#morningAfterSunriseMin;
    else if (preset === 'noon') minute = (day.sunriseMin + day.sunsetMin) / 2;
    else if (preset === 'dusk') minute = day.sunsetMin;
    else if (preset === 'midnight') minute = 0;
    if (minute !== null) minute = (Math.round(minute) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    this.#port.send({ type: 'DebugSetTimeOfDay', minute });
  }

  /**
   * Shifts the date (M4-01) to the middle of `season`, by the year's numbers; null takes the
   * shift back. The year runs on from there.
   */
  setDate(season: Season | null): void {
    const dayOfYear =
      season === null ? null : (SEASON_BALANCE.startDay[season] + MID_SEASON_DAYS) % DAYS_PER_YEAR;
    this.#port.send({ type: 'DebugSetDate', dayOfYear });
  }

  /** Writes the game now (also while paused). */
  saveNow(): void {
    void this.#saves?.saveNow();
  }

  togglePause(): void {
    this.#loop.setPaused(!this.#loop.paused);
  }

  /** One 20 ms step while paused. */
  step(): void {
    if (this.#loop.paused) {
      this.#loop.stepOnce();
    }
  }

  setSpeed(speed: LoopSpeed): void {
    this.#loop.setSpeed(speed);
  }

  /** World accelerator (M1-05): the garden's time runs faster; `null` back to the wall time. */
  setWorldScale(scale: number | null): void {
    this.#port.send({ type: 'DebugSetWorldScale', scale });
  }

  /** Biological accelerator; `null` returns to the phase's own tempo. */
  setBioScale(scale: number | null): void {
    this.#port.send({ type: 'DebugSetBioScale', scale });
  }

  setPhase(phase: GamePhase): void {
    this.#port.send({ type: 'DebugSetPhase', phase });
  }

  /** Drops a piece of food near the entrance (M1-06), to try the ants' work. */
  dropFood(kind: FoodKind): void {
    this.#port.send({ type: 'DebugDropFood', kind });
  }

  /** Lets in an insect of `kind` at the garden's edge (MS-08). */
  callPrey(kind: PreyKind): void {
    this.#port.send({ type: 'DebugCallPrey', kind });
  }

  /** Shows all that is in the garden (MS-04), seen by an ant or not. */
  seeGarden(): void {
    this.#port.send({ type: 'DebugSeeGarden' });
  }

  /** Puts `mg` of waste into the nest (M1-10), to try the cleaning. */
  addWaste(mg: number): void {
    this.#port.send({ type: 'DebugAddWaste', mg });
  }

  /** Grows `mg` of mould among the nest's waste (M10-03). */
  addMould(mg: number): void {
    this.#port.send({ type: 'DebugAddMould', mg });
  }

  /** A winter's event begins now (M10-03). */
  winterSpell(kind: SpellKind): void {
    this.#port.send({ type: 'DebugWinterSpell', kind });
  }

  /** Puts `count` young at the start of `stage` into the brood (M2-01), to watch them hatch. */
  addBrood(stage: BroodStage, count: number): void {
    this.#port.send({ type: 'DebugAddBrood', stage, count });
  }

  /** Empties the colony's stores (M2-03), to try hunger and thirst. */
  emptyStores(): void {
    this.#port.send({ type: 'DebugEmptyStores' });
  }

  loseQueen(): void {
    this.#port.send({ type: 'DebugLoseQueen' });
  }

  /** Drops `pellets` of soil on the mound (M3-01b), to watch it grow without waiting. */
  addSoil(pellets: number): void {
    this.#port.send({ type: 'DebugAddSoil', pellets });
  }

  /** Gives `points` upgrade points (M5-04), to try the upgrade tree. */
  addPoints(points: number): void {
    this.#port.send({ type: 'DebugAddPoints', points });
  }

  /** Reaches every growth level (MJ-02), to watch the colony grow without them. */
  growUp(): void {
    this.#port.send({ type: 'DebugGrowUp' });
  }

  /** Wears ant `antId` by `days` of work outside (M2-03), to watch old age. */
  ageAnt(antId: number, days: number): void {
    this.#port.send({ type: 'DebugAgeAnt', antId, days });
  }

  /** A cloudburst comes with the next garden hour (M5-03a). */
  callCloudburst(): void {
    this.#port.send({ type: 'DebugCallCloudburst' });
  }

  /** Winged ants half grown, and asked again with their wings (M6). */
  raiseAlates(): void {
    this.#port.send({ type: 'DebugRaiseAlates' });
  }

  /** The season's feast falls near the nest now (M5-03b). */
  callFeast(): void {
    this.#port.send({ type: 'DebugCallFeast' });
  }

  /** The passages of the special areas are found at once (M7-07). */
  findWilds(): void {
    this.#port.send({ type: 'DebugFindWilds' });
  }

  /** The web spider spins its web across the ants' way now (M7-06). */
  spinWeb(): void {
    this.#port.send({ type: 'DebugSpinWeb' });
  }

  /** A bird comes to the clearing now (MV-01), a hungry one after the ants if asked (MV-02). */
  callBird(hungry = false): void {
    this.#port.send({ type: 'DebugCallBird', hungry });
  }

  /** One that lies in wait for the ants comes now (MV-04). */
  callAmbush(kind: AmbushKind): void {
    this.#port.send({ type: 'DebugCallAmbush', kind });
  }

  /** A hedgehog or a squirrel passes through now (MV-05). */
  callRoamer(kind: RoamKind): void {
    this.#port.send({ type: 'DebugCallRoamer', kind });
  }

  /** A ladybird flies to the aphids now (MV-04). */
  callLadybird(): void {
    this.#port.send({ type: 'DebugCallLadybird' });
  }

  /** Holds the garden's weather (M1-09); `null` lets it go its own way again. */
  setWeather(kind: WeatherKind | null): void {
    this.#port.send({ type: 'DebugSetWeather', kind });
  }
}
