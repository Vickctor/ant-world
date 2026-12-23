import { WILD_BALANCE } from '@content/balance/wilds';
import type { WeatherKind } from '@domain/climate/Weather';
import type { Season } from '@domain/time/Season';
import { perilous, type WildMoment } from '@domain/wilds/perils';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;
const RULES = WILD_BALANCE.perils;

function moment(
  at: { season?: Season; airC?: number; minute?: number; rainedAgo?: number } = {},
): WildMoment {
  const { season = 'summer', airC = 26, minute = 13 * 60, rainedAgo = 99 } = at;
  const now = 100;
  const kindIn = (slot: number): WeatherKind => (now - slot === rainedAgo ? 'rain' : 'clear');
  return {
    ...{ worldMs: now * HOUR + 5, minute },
    climate: { seasonAt: () => season, airAt: () => airC },
    weather: { kind: rainedAgo === 0 ? 'rain' : 'clear', kindIn },
  };
}

describe('the perils of the special areas', () => {
  it('the centipede hunts but in winter', () => {
    expect(perilous('centipede', moment(), RULES)).toBe(true);
    expect(perilous('centipede', moment({ season: 'winter' }), RULES)).toBe(false);
  });

  it('the sand is hot around a warm midday only', () => {
    const hot = (minute: number, airC = 26) => perilous('heat', moment({ minute, airC }), RULES);
    expect([hot(10 * 60 + 59), hot(11 * 60), hot(15 * 60 + 59), hot(16 * 60)]).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(hot(13 * 60, 23)).toBe(false);
  });

  it('the rain stands in the hollow for three hours', () => {
    const wet = (rainedAgo: number) => perilous('flood', moment({ rainedAgo }), RULES);
    expect([0, 1, 3, 4].map(wet)).toEqual([true, true, true, false]);
    expect(perilous('flood', { ...moment(), weather: null }, RULES)).toBe(false);
  });
});
