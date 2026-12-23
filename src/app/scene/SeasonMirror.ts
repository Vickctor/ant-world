import type { DayInfo, MoistureInfo } from '@application/SimulationPort';
import type { SeasonInfo } from '@application/seasonInfo';
import type { Season } from '@domain/time/Season';
import { type LeafState, leavesOn } from '@view3d/scene/leafYear';
import {
  frostOf,
  type MutableSeasonKey,
  seasonKeyAt,
  snowCoverOf,
  summerKey,
} from '@view3d/scene/seasonLook';

/** The air when the model has no year (the measurement scene): a summer's day. */
const SUMMER_AIR_C = 20;

/**
 * The season as the scene shows it (M4-01b, ADR-0079): the day's look (greens, colour grade,
 * golden hour), the frost and the snow cover, worked out from the model's answers a few times
 * a second, in place.
 */
export class SeasonMirror {
  readonly key: MutableSeasonKey = summerKey();
  /** Which fruit hangs on the forest's plants. */
  season: Season = 'summer';
  /** The autumn's leaves (MR-05). */
  readonly leaves: LeafState = { turned: 0, fallen: 0 };
  frost = 0;
  snow = 0;

  /** Follows the year, the time of day and the snow on the ground. */
  sync(season: SeasonInfo | null, day: DayInfo | null, moisture: MoistureInfo | null): void {
    if (season) {
      seasonKeyAt(season.yearDay, this.key);
      leavesOn(season.yearDay, this.leaves);
      this.season = season.season;
    }
    this.frost = frostOf(day?.dew ?? 0, season?.airC ?? SUMMER_AIR_C);
    this.snow = snowCoverOf(moisture?.snowMm ?? 0);
  }
}
