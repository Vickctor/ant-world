import { MelodyWriter } from '@application/audio/MelodyWriter';
import { AUDIO_BALANCE } from '@content/balance/audio';
import { SeededRng } from '@domain/core/SeededRng';
import { describe, expect, it } from 'vitest';

const M = AUDIO_BALANCE.melody;

describe('MelodyWriter (M5-01)', () => {
  it('writes a short phrase in the bar that rests on the tonic', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const melody = new MelodyWriter(new SeededRng(seed)).write({
        season: 'summer',
        night: false,
      });
      expect(melody.notes.length).toBeGreaterThanOrEqual(2);
      expect(melody.notes.length).toBeLessThanOrEqual(M.maxNotes);
      expect(melody.notes.at(-1)?.semitones).toBe(0);
      for (const note of melody.notes) {
        expect(note.beat).toBeLessThanOrEqual(M.beats);
        expect(note.velocity).toBeGreaterThan(0);
        expect(note.velocity).toBeLessThanOrEqual(1);
      }
    }
  });

  it('only sometimes holds a soft chord under a phrase, so it never drones on', () => {
    const chords = Array.from({ length: 40 }, (_, seed) =>
      new MelodyWriter(new SeededRng(seed + 1)).write({ season: 'summer', night: false }),
    ).filter((melody) => melody.drone.length > 0).length;
    expect(chords).toBeGreaterThan(0);
    expect(chords).toBeLessThan(25);
  });

  it('is the same for the same seed, slower at night and lower in winter', () => {
    const a = new MelodyWriter(new SeededRng(3)).write({ season: 'summer', night: false });
    const b = new MelodyWriter(new SeededRng(3)).write({ season: 'summer', night: false });
    expect(a).toEqual(b);
    const night = new MelodyWriter(new SeededRng(3)).write({ season: 'winter', night: true });
    expect(night.beatMs).toBeGreaterThan(a.beatMs);
    expect(night.tonicHz).toBeLessThan(a.tonicHz);
  });
});
