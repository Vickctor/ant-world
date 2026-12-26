import type { SceneView } from '../ports/SceneViews';
import { SampleWindow } from './SampleWindow';

/** Where the picture was drawn from: the two views and an ant's eye. */
export const FRAME_PLACES = ['garden', 'slice', 'eye'] as const;
export type FramePlace = SceneView | 'eye';

/** The last frames drawn in one place. */
export interface PlaceFrames {
  readonly place: FramePlace;
  /** The middle and the slowest-but-5% time between two frames (ms). */
  readonly middleMs: number;
  readonly slowMs: number;
}

/** About twenty seconds at 60 frames a second. */
const KEPT_FRAMES = 1_200;
/** Fewer tell nothing yet. */
const ENOUGH_FRAMES = 60;
/** A longer gap is a hidden tab or a loaded save, not a slow picture. */
const PAUSE_MS = 2_000;

/** How smoothly each place was drawn lately, for a report of a problem (ADR-0156). */
export class FrameLog {
  readonly #windows: Readonly<Record<FramePlace, SampleWindow>> = {
    garden: new SampleWindow(KEPT_FRAMES),
    slice: new SampleWindow(KEPT_FRAMES),
    eye: new SampleWindow(KEPT_FRAMES),
  };

  /** A frame came `ms` after the one before. */
  note(place: FramePlace, ms: number): void {
    if (ms > 0 && ms < PAUSE_MS) this.#windows[place].push(ms);
  }

  read(): PlaceFrames[] {
    return FRAME_PLACES.filter((place) => this.#windows[place].count >= ENOUGH_FRAMES).map(
      (place) => ({
        place,
        middleMs: this.#windows[place].percentile(50),
        slowMs: this.#windows[place].percentile(95),
      }),
    );
  }
}
