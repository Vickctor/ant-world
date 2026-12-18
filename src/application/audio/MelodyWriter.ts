import { AUDIO_BALANCE } from '@content/balance/audio';
import type { Rng } from '@domain/core/Rng';
import type { Season } from '@domain/time/Season';
import type { Melody, MelodyNote } from '../ports/AudioPort';

const M = AUDIO_BALANCE.melody;
/** Pentatonic scales (semitones): bright for spring and summer, softer for autumn and winter. */
const BRIGHT = [0, 2, 4, 7, 9, 12, 14, 16] as const;
const SOFT = [0, 3, 5, 7, 10, 12, 15, 17] as const;
/** Note lengths to choose from (beats). */
const LENGTHS = [1, 1, 2, 2, 3, 4] as const;

/** What the melody's colour follows. */
export interface MelodyMood {
  readonly season: Season;
  readonly night: boolean;
}

/**
 * Writes the short calm phrases (M5-01, ADR-0084, ADR-0087): a gentle walk on a pentatonic
 * scale, now and then a soft held fifth under it, ending on the tonic. Seeded, so a test can hear the same one again.
 */
export class MelodyWriter {
  readonly #rng: Rng;

  constructor(rng: Rng) {
    this.#rng = rng;
  }

  write(mood: MelodyMood): Melody {
    const scale = mood.season === 'spring' || mood.season === 'summer' ? BRIGHT : SOFT;
    const count = M.minNotes + this.#rng.int(M.maxNotes - M.minNotes + 1);
    return {
      tonicHz: M.tonicHz[mood.season],
      beatMs: mood.night ? M.beatMs.night : M.beatMs.day,
      notes: this.#notes(scale, count),
      drone: this.#rng.chance(M.chordChance) ? [0, 7] : [],
    };
  }

  /** A walk of small steps that rests on the tonic at the end. */
  #notes(scale: readonly number[], count: number): MelodyNote[] {
    const notes: MelodyNote[] = [];
    let step = 2 + this.#rng.int(3);
    let beat = 0;
    const last = M.beats - 4;
    for (let i = 0; i < count - 1 && beat < last; i++) {
      const beats = Math.min(LENGTHS[this.#rng.int(LENGTHS.length)] ?? 1, last - beat);
      notes.push({
        semitones: scale[step] ?? 0,
        beat,
        beats,
        velocity: 0.5 + this.#rng.float() * 0.3,
      });
      beat += beats;
      step = Math.min(scale.length - 1, Math.max(0, step + this.#rng.int(5) - 2));
    }
    notes.push({ semitones: 0, beat: Math.max(beat, 1), beats: 4, velocity: 0.55 });
    return notes;
  }
}
