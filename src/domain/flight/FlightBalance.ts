import type { DifficultyId } from '../difficulty/DifficultyPolicy';
import type { UpgradeId } from '../projects/Upgrade';

type ByMode = Readonly<Record<DifficultyId, number>>;
interface Days {
  readonly fromDay: number;
  readonly toDay: number;
}
interface Meal {
  readonly sugar: number;
  readonly protein: number;
}

/** The nuptial flight's numbers (content/balance/flight.ts). */
export interface FlightBalance {
  readonly needs: {
    readonly workers: ByMode;
    readonly winters: ByMode;
    readonly queen: { readonly strength: number; readonly ageDays: number };
    readonly plenty: { readonly level: number; readonly hours: number };
    readonly broodChambers: number;
    readonly upgrades: readonly UpgradeId[];
  };
  readonly rearing: Days;
  readonly flying: Days;
  readonly brood: {
    readonly share: number;
    readonly least: number;
    readonly most: number;
    readonly queens: number;
  };
  readonly growDays: number;
  readonly food: { readonly young: Meal; readonly grown: Meal };
  readonly day: {
    readonly warmC: number;
    readonly rainHours: number;
    readonly fromMin: number;
    readonly toMin: number;
  };
  readonly course: { readonly gatherMin: number; readonly leaveMin: number };
  readonly ground: {
    readonly lossPerMin: number;
    readonly guardKeeps: number;
    readonly spiderTimes: number;
    readonly nearMm: number;
  };
  readonly guard: ByMode;
  readonly airLoss: readonly number[];
  readonly spiderMin: number;
  readonly stars: { readonly two: number; readonly three: number };
}
