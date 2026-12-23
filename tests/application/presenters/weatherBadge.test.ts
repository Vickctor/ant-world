import { weatherBadge } from '@application/presenters/weatherBadge';
import type { SimulationPort, WeatherInfo } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;
const T0 = 1_000 * HOUR;

function port(dew: WeatherInfo['dew'], dewNow = 0): SimulationPort {
  const weather: WeatherInfo = {
    kind: 'clear',
    since: T0 - HOUR,
    worldMs: T0 + 1_000,
    forced: null,
    storm: null,
    forecast: ['clear', 'clear', 'clear', 'overcast', 'clear', 'clear'],
    hoursSeen: { clear: 1, overcast: 0, rain: 0, drought: 0, heat: 0, snow: 0 },
    slotStart: T0,
    slotMs: HOUR,
    sheltering: false,
    dew,
  };
  const query = ({ type }: { type: string }) =>
    type === 'Weather' ? weather : type === 'Day' ? { middayRest: false, dew: dewNow } : null;
  return { query } as unknown as SimulationPort;
}

describe('the dew on the HUD (M5-02d, ADR-0092)', () => {
  const dawn = { from: T0 + 3.5 * HOUR, until: T0 + 6.5 * HOUR, kind: 'drought', strength: 0.7 };

  it('marks the forecast’s hours with dew and tells how much the next dawn brings', () => {
    const badge = weatherBadge(port({ ...dawn, kind: 'drought' }), null);
    expect(badge?.forecast.map((h) => h.dew)).toEqual([false, false, true, true, true, true]);
    expect(badge?.dew).toEqual({ level: 'some', from: dawn.from, until: dawn.until, now: false });
    expect(weatherBadge(port({ ...dawn, kind: 'clear', strength: 1 }), null)?.dew?.level).toBe(
      'full',
    );
  });

  it('marks no hour when rain brings none, and says the grass is wet while it is', () => {
    const none = weatherBadge(port({ ...dawn, kind: 'rain', strength: 0 }), null);
    expect(none?.forecast.some((h) => h.dew)).toBe(false);
    expect(none?.dew?.level).toBe('none');
    expect(weatherBadge(port({ ...dawn, kind: 'clear', strength: 1 }, 0.8), null)?.dew?.now).toBe(
      true,
    );
  });

  it('keeps the previous badge while nothing changed', () => {
    const p = port({ ...dawn, kind: 'clear', strength: 1 });
    const first = weatherBadge(p, null);
    expect(weatherBadge(p, first)).toBe(first);
  });
});
