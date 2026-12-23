import { gardenDaylight, sliceDaylight } from '@view3d/scene/daylight';
import { describe, expect, it } from 'vitest';

describe('gardenDaylight', () => {
  it('is brightest at noon, darkest at night, yet the night stays readable', () => {
    const noon = gardenDaylight(60, 180, 'clear');
    const morning = gardenDaylight(12, 100, 'clear');
    const night = gardenDaylight(-30, 0, 'clear');
    expect(noon.sun).toBeGreaterThan(morning.sun);
    expect(morning.sun).toBeGreaterThan(night.sun);
    expect(night.sun).toBeGreaterThanOrEqual(0.3);
    expect(night.sky).toBeGreaterThanOrEqual(0.5);
    // Blue moonlight, a dark blue sky, a dim brightness.
    expect(night.sunColor[2]).toBeGreaterThan(night.sunColor[0]);
    expect(night.haze[2]).toBeGreaterThan(night.haze[0]);
    expect(night.brightness).toBeLessThan(0.3);
    expect(noon.brightness).toBe(1);
  });

  it('warms the light at sunrise and mixes the key states in between', () => {
    const sunrise = gardenDaylight(2, 90, 'clear');
    expect(sunrise.sunColor[0]).toBeGreaterThan(sunrise.sunColor[2] * 2);
    const between = gardenDaylight(7, 90, 'clear');
    const morning = gardenDaylight(12, 90, 'clear');
    expect(between.sun).toBeGreaterThan(sunrise.sun);
    expect(between.sun).toBeLessThan(morning.sun);
  });

  it('shines from the sun by day, never from below the horizon, and from the moon at night', () => {
    const [x, y, z] = gardenDaylight(40, 180, 'clear').direction;
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 9);
    // Due south (+z), high.
    expect(z).toBeGreaterThan(0.7);
    expect(Math.abs(x)).toBeLessThan(1e-9);
    // A rising sun in the east lights from the east, but from at least 10° up.
    const [ex, ey] = gardenDaylight(1, 90, 'clear').direction;
    expect(ex).toBeGreaterThan(0.9);
    expect(ey).toBeCloseTo(Math.sin((10 * Math.PI) / 180), 6);
    // At night the moon's direction, wherever the sun is.
    const moon = gardenDaylight(-30, 0, 'clear').direction;
    const later = gardenDaylight(-40, 300, 'clear').direction;
    for (let k = 0; k < 3; k++) expect(later[k]).toBeCloseTo(moon[k] ?? 0, 9);
  });

  it('lets the weather dim or warm it, as before', () => {
    const clear = gardenDaylight(35, 180, 'clear');
    expect(clear.sun).toBeCloseTo(2.6, 9);
    expect(gardenDaylight(35, 180, 'rain').sun).toBeLessThan(clear.sun / 3);
    expect(gardenDaylight(35, 180, 'heat').sun).toBeGreaterThan(clear.sun);
    expect(gardenDaylight(35, 180, null)).toEqual(clear);
  });
});

describe('sliceDaylight', () => {
  it('cools the slice at night, and hardly dims it', () => {
    const day = sliceDaylight(0);
    expect(day.tint).toEqual([1, 1, 1]);
    const night = sliceDaylight(1);
    expect(night.sun).toBeLessThan(day.sun);
    expect(night.sun).toBeGreaterThan(day.sun * 0.9);
    expect(night.tint[2]).toBeGreaterThan(night.tint[0]);
    expect(sliceDaylight(2)).toEqual(night);
  });

  it('gives the fill what the clouds take from the key light', () => {
    const clear = sliceDaylight(1);
    const rain = sliceDaylight(1, 'rain');
    expect(rain.sun).toBeLessThan(clear.sun);
    expect(rain.sky).toBeGreaterThan(clear.sky);
  });
});
