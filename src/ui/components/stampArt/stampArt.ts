import type { StampId } from '@domain/progress/Stamp';
import type { ComponentType } from 'react';
import { FirstEggArt, FirstPupaArt, FirstWorkerArt } from './broodArt';
import { FirstFlightArt } from './flightArt';
import {
  AphidsArt,
  FruitArt,
  HoneydewArt,
  InsectArt,
  NutArt,
  RainArt,
  SeedsArt,
} from './gardenArt';
import { Observed1Art, Observed5Art, Observed15Art } from './observerArt';
import { Workers25Art, Workers50Art, Workers100Art, Workers200Art } from './sizeArt';
import { DayArt, MonthArt, WeekArt, YearArt } from './timeArt';

/** Each stamp's own drawing (M2-07): the owner asked for one per stamp. */
export const STAMP_ART: Readonly<Record<StampId, ComponentType>> = {
  firstEgg: FirstEggArt,
  firstPupa: FirstPupaArt,
  firstWorker: FirstWorkerArt,
  firstFlight: FirstFlightArt,
  workers25: Workers25Art,
  workers50: Workers50Art,
  workers100: Workers100Art,
  workers200: Workers200Art,
  aphids: AphidsArt,
  honeydew: HoneydewArt,
  insect: InsectArt,
  seeds: SeedsArt,
  biscuit: NutArt,
  apple: FruitArt,
  rain: RainArt,
  day: DayArt,
  week: WeekArt,
  month: MonthArt,
  year: YearArt,
  observed1: Observed1Art,
  observed5: Observed5Art,
  observed15: Observed15Art,
};
