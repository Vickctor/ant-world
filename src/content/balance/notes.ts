import { NEEDS_BALANCE } from './needs';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/**
 * Decision notes (M2-06b, ADR-0034, ADR-0039): when the journal asks, what the answers do,
 * and when their shift ends. The owner chose the occasions, the answers, the 70%, the rally,
 * the two minutes, the hour between notes and the three hours at most; the levels are
 * proposals, to be tuned by playing.
 */
export const NOTES_BALANCE = {
  /** A note waits this long for an answer (real time), then it goes, and nothing changes. */
  showMs: 2 * MS_PER_MINUTE,
  /** At least this much garden time from one note to the next. */
  gapMs: MS_PER_HOUR,
  /** The player's alarm calls everyone home for at most this long (garden time, MS-11). */
  alarmMs: MS_PER_HOUR,
  shift: {
    /** A raised work gets at least this share; the others shrink in proportion. */
    atLeastPercent: 70,
    /** A shift ends with its occasion, at the latest after this long (garden time). */
    maxMs: 3 * MS_PER_HOUR,
    effects: {
      gatherBeforeRain: { raise: 'forage', pause: null, rally: true, stayIn: false },
      homeBeforeRain: { raise: null, pause: null, rally: false, stayIn: true },
      tendBeforeRain: { raise: 'tend', pause: null, rally: true, stayIn: false },
      seekProtein: { raise: 'forage', pause: null, rally: true, stayIn: false },
      // Honeydew is sugar only: the tenders forage instead, with no reserve sent out.
      aphidsWait: {
        raise: null,
        pause: { kind: 'tend', into: 'forage' },
        rally: false,
        stayIn: false,
      },
      cleanMore: { raise: 'clean', pause: null, rally: true, stayIn: false },
    },
  },
  /** Rain is coming when the forecast shows it within this many hours (it is not raining). */
  rain: { withinHours: 2 },
  /**
   * The larvae want protein: the protein meter is low (as the HUD shows it) and there are at
   * least `minLarvae` larvae, and at least `larvaePerWorker` of one per worker. The occasion
   * is over, and a shift ends, once the meter is back at `recoverAt`.
   */
  protein: { below: NEEDS_BALANCE.lowBelow, minLarvae: 5, larvaePerWorker: 0.2, recoverAt: 50 },
  /** The nest is dirty: its cleanliness meter is low; clean again at `recoverAt`. */
  waste: { below: NEEDS_BALANCE.lowBelow, recoverAt: 75 },
} as const;
