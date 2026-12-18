import { type AmbienceInputs, ambienceMix } from '@application/audio/ambienceMix';
import { AUDIO_BALANCE } from '@content/balance/audio';
import { describe, expect, it } from 'vitest';

const A = AUDIO_BALANCE.ambience;
const NOON: AmbienceInputs = {
  weather: 'clear',
  minuteOfDay: 720,
  sunriseMin: 360,
  nightness: 0,
  airC: 22,
  view: 'garden',
  closeness: 0,
};

describe('ambienceMix (M5-01)', () => {
  it('sings the dawn chorus at sunrise, a little by day, and leaves the night to crickets', () => {
    const dawn = ambienceMix({ ...NOON, minuteOfDay: 360 });
    const noon = ambienceMix(NOON);
    const night = ambienceMix({ ...NOON, minuteOfDay: 0, nightness: 1 });
    expect(dawn.birds).toBeCloseTo(A.birdsDawn);
    expect(noon.birds).toBeCloseTo(A.birdsDay);
    expect(night.birds).toBe(0);
    expect(noon.crickets).toBe(0);
    expect(night.crickets).toBeCloseTo(A.crickets);
  });

  it('lets the crickets wait for warmth', () => {
    const cold = ambienceMix({ ...NOON, airC: 8, nightness: 1, minuteOfDay: 0 });
    expect(cold.crickets).toBe(0);
  });

  it('brings rain only while it rains, and hushes the birds in it', () => {
    const rain = ambienceMix({ ...NOON, weather: 'rain' });
    expect(rain.rain).toBeGreaterThan(0);
    expect(rain.birds).toBeCloseTo(A.birdsDay * A.wetQuiet);
    expect(ambienceMix({ ...NOON, weather: 'overcast' }).rain).toBe(0);
  });

  it('muffles everything in the nest slice and rustles with the camera close', () => {
    expect(ambienceMix({ ...NOON, view: 'slice' }).muffle).toBe(1);
    expect(ambienceMix(NOON).muffle).toBe(0);
    expect(ambienceMix({ ...NOON, closeness: A.rustleFrom }).rustle).toBe(0);
    expect(ambienceMix({ ...NOON, closeness: 1 }).rustle).toBeCloseTo(A.rustle);
  });

  it('has no constant bed under the music: no wind, no hum (ADR-0087)', () => {
    expect(Object.keys(ambienceMix(NOON)).sort()).toEqual(
      ['birds', 'crickets', 'muffle', 'rain', 'rustle'].sort(),
    );
    expect(ambienceMix({ ...NOON, weather: null })).toEqual(ambienceMix(NOON));
  });
});
