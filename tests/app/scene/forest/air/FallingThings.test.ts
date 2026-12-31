import { FallingThings } from '@app/scene/forest/air/FallingThings';
import { fallShares, wetness } from '@app/scene/forest/air/fallShares';
import {
  FALL_WAYS,
  FALLS,
  type Fall,
  type FallKind,
  fallAt,
  isOver,
} from '@app/scene/forest/air/falls';
import { gossamerShown } from '@app/scene/forest/air/GossamerView';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import { describe, expect, it } from 'vitest';

const pose = () => ({ x: 0, y: 0, z: 0, yaw: 0, fold: 0, size: 0 });
const fallen = (kind: FallKind, ageS: number): Fall => ({
  ...{ kind, x: 10, z: 20, groundY: 5, seed: 7, ageS },
  highMm: 300,
});
const summer = {
  weather: 'clear' as const,
  ...{ dew: 0, wet: 0.3, yearDay: 190 },
  leaves: { turned: 0, fallen: 0 },
};
const autumn = { ...summer, yearDay: 285, leaves: { turned: 0.9, fallen: 0.4 } };
const shares = (now: typeof summer | object) =>
  fallShares({ ...summer, ...now }, { leaf: 0, acorn: 0, fluff: 0, drop: 0 });

describe('what falls in the forest (MV-03)', () => {
  it('brings a leaf, an acorn and a drop down to the ground, never under it', () => {
    for (const kind of ['leaf', 'acorn', 'drop'] as const) {
      const { airS, liesS } = FALL_WAYS[kind];
      expect(fallAt(fallen(kind, 0), 0.5, pose()).y).toBeGreaterThan(250);
      for (let t = 0; t < airS + liesS; t += 0.05) {
        expect(fallAt(fallen(kind, t), 0.5, pose()).y).toBeGreaterThanOrEqual(5);
      }
      const down = fallAt(fallen(kind, airS + liesS * 0.9), 0.5, pose());
      expect(down.y).toBeLessThan(6);
      expect(isOver(fallen(kind, airS + liesS))).toBe(true);
    }
  });

  it('carries a seed by on the wind, farther in a stronger one', () => {
    const way = (wind: number) => {
      const [from, to] = [0, 14].map((t) => fallAt(fallen('fluff', t), wind, pose()));
      return Math.hypot((to?.x ?? 0) - (from?.x ?? 0), (to?.z ?? 0) - (from?.z ?? 0));
    };
    expect(way(1)).toBeGreaterThan(2 * way(0));
  });

  it('follows the year and the weather', () => {
    expect(shares({})).toEqual({ leaf: 0.12, acorn: 0, fluff: 1, drop: 0 });
    expect(shares(autumn)).toEqual({ leaf: 1, acorn: 1, fluff: 0, drop: 0 });
    expect(shares({ weather: 'rain' })).toMatchObject({ fluff: 0, drop: 1 });
    expect(shares({ wet: 0.8 }).drop).toBe(1);
    const winter = { yearDay: 10, weather: 'snow', wet: 1, leaves: { turned: 1, fallen: 1 } };
    expect(shares(winter)).toEqual({ leaf: 0, acorn: 0, fluff: 0, drop: 0 });
    expect(gossamerShown(260, 1, 0, false)).toBeGreaterThan(gossamerShown(260, 0, 0, false));
    expect(gossamerShown(190, 1, 1, false) + gossamerShown(260, 1, 1, true)).toBe(0);
  });

  it('measures how wet the ground is', () => {
    expect(wetness(undefined)).toBe(0);
    expect(wetness(new Float32Array(10_000).fill(0.5))).toBeCloseTo(0.5);
  });
});

describe('FallingThings (MV-03)', () => {
  const focus = { x: 0, y: 0, z: 0, distance: 400 } as ViewFocus;
  const blossoms = [{ x: 30, y: 40, z: 10, seed: 3 }];
  const oaks = [{ x: 0, z: 0, reachMm: 5_000 }];
  const watch = (now: typeof summer, calm = false, trees = oaks) => {
    const things = new FallingThings({ heightAt: () => 0, oaks: trees, blossoms }, null);
    const most = { leaf: 0, acorn: 0, fluff: 0, drop: 0 };
    for (let s = 0; s < 120; s += 0.1) {
      things.update(0.1, now, 0.4, focus, calm);
      for (const kind of FALLS) most[kind] = Math.max(most[kind], things.count(kind));
    }
    things.dispose();
    return most;
  };

  it('shows them about the place looked at, acorns only under an oak', () => {
    const now = watch(autumn);
    expect(now.leaf).toBeGreaterThan(2);
    expect(now.acorn).toBeGreaterThan(0);
    expect(now.fluff).toBe(0);
    expect(watch(autumn, false, []).acorn).toBe(0);
    expect(watch({ ...summer, wet: 0.9 }).drop).toBeGreaterThan(1);
  });

  it('lets nothing fall where the player asked for less motion', () => {
    expect(watch(autumn, true)).toEqual({ leaf: 0, acorn: 0, fluff: 0, drop: 0 });
  });
});
