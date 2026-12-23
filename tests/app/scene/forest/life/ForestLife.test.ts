import { butterflyAt, crawlerAt, critterShares } from '@app/scene/forest/life/critterWays';
import { ForestLife } from '@app/scene/forest/life/ForestLife';
import type { Home } from '@app/scene/forest/life/homes';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import { summerUndergrowth } from '@view3d/scene/undergrowthYear';
import { describe, expect, it } from 'vitest';

const homes: Home[] = Array.from({ length: 60 }, (_, k) => ({
  x: (k % 10) * 60,
  y: 40,
  z: Math.floor(k / 10) * 60,
  seed: k * 7_919 + 3,
}));
const pose = () => ({ x: 0, y: 0, z: 0, yaw: 0, wings: 0 });
const shares = (over: object) => [
  ...critterShares(
    { undergrowth: summerUndergrowth(), sun: 1, weather: 'clear', dew: 0, ...over },
    new Float64Array(3),
  ),
];

function seen(life: ForestLife, seconds: number, sun = 1, calm = false) {
  for (let s = 0; s < seconds; s += 0.1) life.update(0.1, sun, 300, calm);
  const out: string[] = [];
  for (let k = 0; life.kindAt(k); k++) out.push(life.kindAt(k) ?? '');
  return out;
}

describe('the small animals’ ways (M7-04)', () => {
  it('takes a butterfly smoothly from blossom to blossom', () => {
    const at = pose();
    const before = pose();
    butterflyAt(homes, 5, 0, before);
    const sat = new Set<string>();
    for (let t = 0.02; t < 120; t += 0.02) {
      butterflyAt(homes, 5, t, at);
      expect(Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z)).toBeLessThan(12);
      const home = homes.find((h) => h.x === at.x && h.y === at.y && h.z === at.z);
      if (home) sat.add(`${home.seed}`);
      Object.assign(before, at);
    }
    expect(sat.size).toBeGreaterThan(5);
  });

  it('keeps a snail near its home, and slow', () => {
    const home = homes[0] as Home;
    const at = pose();
    const before = crawlerAt('snail', home, 5, 0, pose());
    for (let t = 1; t < 300; t++) {
      crawlerAt('snail', home, 5, t, at);
      expect(Math.hypot(at.x - before.x, at.z - before.z)).toBeLessThan(2);
      expect(Math.hypot(at.x - home.x, at.z - home.z)).toBeLessThan(40);
      Object.assign(before, at);
    }
  });

  it('shows butterflies in the sun over flowers, snails most in the wet, none in winter', () => {
    const [butterflies, ladybirds, snails] = shares({});
    expect(butterflies).toBe(1);
    expect(ladybirds).toBe(1);
    expect(shares({ weather: 'rain', sun: 0 })[0]).toBe(0);
    expect(shares({ sun: 0 })[0]).toBe(0);
    expect(shares({ weather: 'rain' })[2]).toBeGreaterThan(snails ?? 1);
    expect(shares({ weather: 'drought' })[2]).toBeLessThan(snails ?? 0);
    const winter = { flower: 0, fern: 0, mushroom: 0, withered: 1 };
    expect(shares({ undergrowth: winter })).toEqual([0, 0, 0]);
  });
});

describe('ForestLife (M7-04)', () => {
  it('comes with a region’s undergrowth, can be clicked, and goes with it', () => {
    const life = new ForestLife(() => 0, null);
    life.settle(4, { flowers: homes, damp: homes });
    const about = seen(life, 3);
    expect(new Set(about)).toEqual(new Set(['butterfly', 'ladybird']));
    expect(life.cylinders[2]).toBeGreaterThan(0);
    // The same ones again when the ants come back.
    life.settle(4, { flowers: homes, damp: homes });
    expect(seen(life, 3)).toEqual(about);
    // Rain sends the butterflies away and brings the snails.
    life.setWeather('rain');
    const wet = new Set(seen(life, 3, 0));
    expect(wet.has('snail')).toBe(true);
    expect(wet.has('butterfly')).toBe(false);
    life.leave(4);
    expect(seen(life, 3)).toEqual([]);
    expect(life.cylinders.slice(0, UPRIGHT_FLOATS)).toEqual(new Float64Array(UPRIGHT_FLOATS));
    life.dispose();
  });

  it('sits still when the player asked for less motion', () => {
    const life = new ForestLife(() => 0, null);
    life.settle(4, { flowers: homes, damp: homes });
    seen(life, 3, 1, true);
    const at = life.cylinders.slice();
    seen(life, 1, 1, true);
    expect(life.cylinders).toEqual(at);
    life.dispose();
  });
});
