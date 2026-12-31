import { gardenDaylight } from '@view3d/scene/daylight';
import { type FilmHour, filmDaylight } from '@view3d/scene/filmDaylight';
import { describe, expect, it } from 'vitest';

const HOURS = {
  noon: { elevationDeg: 60, azimuthDeg: 180, night: 0, sun: 1 },
  dawn: { elevationDeg: 3, azimuthDeg: 90, night: 0, sun: 1 },
  rain: { elevationDeg: 60, azimuthDeg: 180, night: 0, sun: 0.3 },
  midnight: { elevationDeg: -30, azimuthDeg: 0, night: 1, sun: 1 },
} satisfies Record<string, FilmHour>;

const at = (name: keyof typeof HOURS) => {
  const hour = HOURS[name];
  const plain = gardenDaylight(
    hour.elevationDeg,
    hour.azimuthDeg,
    name === 'rain' ? 'rain' : 'clear',
  );
  return { plain, film: filmDaylight(plain, hour) };
};

describe('filmDaylight', () => {
  it('lowers the noon sun, and makes it stronger and warmer', () => {
    const { plain, film } = at('noon');
    expect(film.direction[1]).toBeLessThan(plain.direction[1]);
    expect(film.direction[1]).toBeGreaterThan(0);
    expect(film.sun).toBeGreaterThan(plain.sun);
    const warmth = ({ sunColor }: typeof film) => sunColor[0] / sunColor[2];
    expect(warmth(film)).toBeGreaterThan(warmth(plain));
  });

  it('strengthens a low sun less than a high one', () => {
    const gain = ({ plain, film }: ReturnType<typeof at>) => film.sun / plain.sun;
    expect(gain(at('dawn'))).toBeLessThan(gain(at('noon')));
  });

  it('never leaves the shadows darker than the usual look in the rain and at night', () => {
    for (const name of ['rain', 'midnight'] as const) {
      const { plain, film } = at(name);
      expect(film.sky).toBeGreaterThanOrEqual(plain.sky);
      expect(film.sun).toBeGreaterThanOrEqual(plain.sun);
      expect(film.haze[0]).toBeCloseTo(plain.haze[0], 5);
      for (const k of [0, 1, 2] as const)
        expect(film.groundColor[k]).toBeGreaterThan(plain.groundColor[k]);
    }
  });

  it('has no jump between neighbouring heights of the sun', () => {
    let last: number | null = null;
    for (let elevationDeg = -10; elevationDeg <= 60; elevationDeg += 0.5) {
      const plain = gardenDaylight(elevationDeg, 120, 'clear');
      const { sun } = filmDaylight(plain, { elevationDeg, azimuthDeg: 120, night: 0, sun: 1 });
      const gain = sun / plain.sun;
      if (last !== null) expect(Math.abs(gain - last)).toBeLessThan(0.05);
      last = gain;
    }
  });
});
