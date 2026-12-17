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

  it('lets the crickets and the hum wait for warmth', () => {
    const cold = ambienceMix({ ...NOON, airC: 8, nightness: 1, minuteOfDay: 0 });
    expect(cold.crickets).toBe(0);
    expect(ambienceMix({ ...NOON, airC: A.humFromC }).hum).toBe(0);
    expect(ambienceMix({ ...NOON, airC: A.humFullC + 5 }).hum).toBeCloseTo(A.hum);
  });

  it('brings rain, hushes the birds in it, and blows harder under cloud', () => {
    const rain = ambienceMix({ ...NOON, weather: 'rain' });
    expect(rain.rain).toBeGreaterThan(0);
    expect(rain.birds).toBeCloseTo(A.birdsDay * A.wetQuiet);
    expect(ambienceMix({ ...NOON, weather: 'overcast' }).wind).toBeGreaterThan(
      ambienceMix(NOON).wind,
    );
  });

  it('muffles everything in the nest slice and rustles with the camera close', () => {
    expect(ambienceMix({ ...NOON, view: 'slice' }).muffle).toBe(1);
    expect(ambienceMix(NOON).muffle).toBe(0);
    expect(ambienceMix({ ...NOON, closeness: A.rustleFrom }).rustle).toBe(0);
    expect(ambienceMix({ ...NOON, closeness: 1 }).rustle).toBeCloseTo(A.rustle);
  });

  it('keeps a breeze where there is no weather', () => {
    expect(ambienceMix({ ...NOON, weather: null }).wind).toBe(A.wind.clear);
  });
});
