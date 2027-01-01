import { hawkPreyAt, overAt } from '@app/scene/forest/life/airWays';
import { callAt, comeDown, nearAt } from '@app/scene/forest/life/courting';
import { CRITTERS, type CritterKind, TRAITS } from '@app/scene/forest/life/critterKinds';
import { critterShares } from '@app/scene/forest/life/critterShares';
import { crawlerAt, flitAt, roamerAt } from '@app/scene/forest/life/critterWays';
import { ForestLife } from '@app/scene/forest/life/ForestLife';
import { addGroundHomes, type Home, noHomes } from '@app/scene/forest/life/homes';
import { leaperAt, leapNow } from '@app/scene/forest/life/leaps';
import { SHAPE_OF } from '@app/scene/forest/life/shapeOf';
import { Glimpses } from '@app/scene/watch/Glimpses';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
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
const summer = {
  undergrowth: summerUndergrowth(),
  weather: 'clear' as const,
  ...{ sun: 1, brightness: 1, dew: 0, wet: 0.3, yearDay: 190 },
};
const shares = (over: object) =>
  critterShares(
    { ...summer, ...over },
    Object.fromEntries(CRITTERS.map((kind) => [kind, 0])) as Record<CritterKind, number>,
  );
/** Homes of every kind at the same places. */
const everywhere = { ...noHomes(), flowers: homes, damp: homes };

function seen(life: ForestLife, seconds: number, sun = 1, calm = false) {
  for (let s = 0; s < seconds; s += 0.1)
    life.update(0.1, sun, { x: 300, z: 150, distance: 300 }, calm);
  const out: string[] = [];
  for (let k = 0; life.kindAt(k); k++) out.push(life.kindAt(k) ?? '');
  return out;
}

describe('the small animals’ ways (M7-04)', () => {
  it('takes a butterfly smoothly from blossom to blossom', () => {
    const at = pose();
    const before = pose();
    flitAt('butterfly', homes, 5, 0, before);
    const sat = new Set<string>();
    for (let t = 0.02; t < 120; t += 0.02) {
      flitAt('butterfly', homes, 5, t, at);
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

  it('flies the bees straighter and rests them on the blossoms', () => {
    for (const kind of ['bee', 'bumblebee'] as const) {
      const at = pose();
      let sat = 0;
      for (let t = 0; t < 120; t += 0.1) {
        flitAt(kind, homes, 5, t, at);
        if (homes.some((h) => h.x === at.x && h.y === at.y && h.z === at.z)) sat++;
      }
      expect(sat).toBeGreaterThan(600);
    }
  });

  it('winds the worms, woodlice and millipedes on without a jump or a sharp turn', () => {
    const home = homes[0] as Home;
    for (const kind of ['earthworm', 'woodlice', 'millipede'] as const) {
      const at = pose();
      const before = roamerAt(kind, home, 5, 0, pose());
      for (let t = 0.1; t < 200; t += 0.1) {
        roamerAt(kind, home, 5, t, at);
        expect(Math.hypot(at.x - before.x, at.z - before.z)).toBeLessThan(1.5);
        const turned = Math.abs(Math.sin((at.yaw - before.yaw) / 2));
        expect(turned).toBeLessThan(0.1);
        expect(Math.hypot(at.x - home.x, at.z - home.z)).toBeLessThan(50);
        Object.assign(before, at);
      }
    }
  });

  it('keeps the flyers over their place', () => {
    const home = homes[0] as Home;
    for (const kind of ['dragonfly', 'midges', 'firefly'] as const) {
      const at = pose();
      for (let t = 0; t < 100; t += 0.05) {
        overAt(kind, home, 5, t, at);
        expect(at.y).toBeGreaterThan(home.y + 15);
        expect(Math.hypot(at.x - home.x, at.z - home.z)).toBeLessThan(260);
      }
    }
  });

  it('has a fly now and then where the dragonfly darts, and it catches that very one', () => {
    const home = homes[0] as Home;
    const [fly, hawk] = [pose(), pose()];
    let [before, catches] = [null as string | null, 0];
    for (let t = 0; t < 600; t += 1 / 60) {
      const last = { ...fly };
      const now = hawkPreyAt(home, 5, t, fly);
      if (now === 'caught') {
        overAt('dragonfly', home, 5, t, hawk);
        expect(Math.hypot(fly.x - hawk.x, fly.y - hawk.y, fly.z - hawk.z)).toBeLessThan(12);
      }
      if (now === 'caught' && before !== 'caught') {
        catches++;
        expect(before).toBe('flies');
        expect(Math.hypot(fly.x - last.x, fly.y - last.y, fly.z - last.z)).toBeLessThan(20);
      }
      before = now;
    }
    expect(catches).toBeGreaterThan(5);
    expect(catches).toBeLessThan(40);
  });

  it('shows the hunt to the journal, and a click still finds the dragonfly', () => {
    const life = new ForestLife(() => 0, null);
    life.settle(4, { ...noHomes(), water: homes });
    const glimpses = new Glimpses();
    let hunts = 0;
    for (let s = 0; s < 120; s += 0.1) {
      expect(new Set(seen(life, 0.1))).not.toContain('midges');
      glimpses.clear();
      life.glimpse(glimpses);
      for (let k = 0; k < glimpses.count; k++) if (glimpses.idAt(k) === 'dragonflyHunt') hunts++;
    }
    expect(hunts).toBeGreaterThan(5);
    life.dispose();
  });

  it('brings the firefly down to the light in the grass, without a jump, and up again', () => {
    const home = homes[0] as Home;
    const [now, last] = [pose(), pose()];
    let meets = 0;
    let before = 0;
    for (let t = 0; t < 1_200; t += 1 / 30) {
      const near = nearAt(5, t);
      overAt('firefly', home, 5, t, now);
      comeDown(home, near, now);
      const moved = Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z);
      if (t > 0) expect(moved).toBeLessThan(13);
      Object.assign(last, now);
      if (near > 0) expect(callAt(5, t)).toBeGreaterThan(0);
      if (near === 1 && before < 1) meets++;
      if (near === 1) expect(Math.hypot(now.x - home.x, now.z - home.z)).toBeLessThan(10);
      before = near;
    }
    expect(meets).toBeGreaterThan(3);
    expect(meets).toBeLessThan(22);
  });

  it('shows the journal the pair by night, and none by day', () => {
    for (const [brightness, met] of [
      [0.22, true],
      [1, false],
    ] as const) {
      const life = new ForestLife(() => 0, null);
      life.settle(4, { ...noHomes(), open: homes });
      life.setBrightness(brightness);
      const glimpses = new Glimpses();
      let pairs = 0;
      for (let s = 0; s < 120; s += 0.1) {
        seen(life, 0.1, 0);
        glimpses.clear();
        life.glimpse(glimpses);
        for (let k = 0; k < glimpses.count; k++) if (glimpses.idAt(k) === 'fireflyPair') pairs++;
      }
      expect(pairs > 0).toBe(met);
      life.dispose();
    }
  });

  it('leaps from place to place in an arch, and lands where the next leap begins', () => {
    const home = homes[0] as Home;
    const state = { leap: 3, sinceS: 9 };
    const landed = { ...leaperAt('bushCricket', home, 5, state, pose()) };
    leapNow(state);
    const start = leaperAt('bushCricket', home, 5, state, pose());
    expect([start.x, start.y, start.z]).toEqual([landed.x, 0, landed.z]);
    let top = 0;
    for (; state.sinceS < 1.2; state.sinceS += 0.02) {
      top = Math.max(top, leaperAt('bushCricket', home, 5, state, pose()).y);
    }
    expect(top).toBeGreaterThan(80);
    expect(leaperAt('bushCricket', home, 5, state, pose()).y).toBe(0);
  });

  it('brings each out in its own season, hour and weather', () => {
    const day = shares({});
    expect(day.butterfly).toBe(1);
    expect(day.ladybird).toBe(1);
    expect(day.bee).toBe(1);
    expect(day.dragonfly).toBe(1);
    expect(day.firefly + day.midges + day.earthworm).toBe(0);
    const rain = shares({ weather: 'rain', sun: 0, brightness: 0.8 });
    expect(rain.butterfly + rain.bee + rain.dragonfly + rain.midges).toBe(0);
    expect(rain.bumblebee).toBeGreaterThan(0);
    expect(rain.snail).toBeGreaterThan(day.snail);
    expect(rain.earthworm).toBe(1);
    // The worms are about for a while after it.
    expect(shares({ wet: 0.85 }).earthworm).toBe(1);
    expect(shares({ weather: 'drought' }).snail).toBeLessThan(day.snail);
    expect(shares({ sun: 0, brightness: 0.65 }).midges).toBeGreaterThan(0.9);
    const night = shares({ sun: 0, brightness: 0.22 });
    expect(night.firefly).toBe(1);
    expect(night.butterfly + night.midges + night.bushCricket).toBe(0);
    expect(shares({ sun: 0, brightness: 0.22, yearDay: 260 }).firefly).toBe(0);
    const winter = { flower: 0, fern: 0, mushroom: 0, withered: 1 };
    const cold = shares({ undergrowth: winter, weather: 'snow', yearDay: 10 });
    expect(Object.values(cold).every((share) => share === 0)).toBe(true);
  });
});

describe('the small animals’ places and shapes (MV-03)', () => {
  it('finds places by the logs, over the pool and on open ground', () => {
    const ground = new GardenGround(FOREST);
    const places = noHomes();
    addGroundHomes(ground, places);
    expect(places.wood.length).toBeGreaterThan(8);
    expect(places.water).toHaveLength(2);
    expect(places.open.length).toBeGreaterThan(20);
    expect(places.air.length).toBeGreaterThan(5);
    for (const { x, z } of places.open) {
      expect(ground.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius)).toBe(false);
    }
  });

  it('has a shape for each, of numbers only, its feet at the ground', () => {
    for (const kind of CRITTERS) {
      const shape = SHAPE_OF[kind]();
      const at = shape.getAttribute('position');
      let low = Number.POSITIVE_INFINITY;
      for (let k = 0; k < at.count; k++) low = Math.min(low, at.getY(k));
      for (const name of ['position', 'normal', 'shade', 'part']) {
        expect(Array.from(shape.getAttribute(name).array).every(Number.isFinite)).toBe(true);
      }
      if (TRAITS[kind].way !== 'air') expect(Math.abs(low)).toBeLessThan(0.5);
    }
  });

  it('turns the worm’s skin outwards', () => {
    const shape = SHAPE_OF.earthworm();
    const [at, normal] = [shape.getAttribute('position'), shape.getAttribute('normal')];
    let out = 0;
    for (let k = 0; k < at.count; k++) if ((at.getY(k) - 1.9) * normal.getY(k) > 0) out++;
    expect(out / at.count).toBeGreaterThan(0.7);
  });
});

describe('ForestLife (M7-04)', () => {
  it('comes with a region’s undergrowth, can be clicked, and goes with it', () => {
    const life = new ForestLife(() => 0, null);
    life.settle(4, everywhere);
    const about = seen(life, 3);
    expect(new Set(about)).toEqual(
      new Set(['butterfly', 'ladybird', 'bumblebee', 'bee', 'springtails']),
    );
    expect(life.cylinders[2]).toBeGreaterThan(0);
    // The debug panel finds one that is about, and none of those that are not.
    expect(life.find('bee')).toMatchObject({ nearMm: 300 });
    expect(life.find('snail')).toBeNull();
    // The same ones again when the ants come back.
    life.settle(4, everywhere);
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
    life.settle(4, everywhere);
    seen(life, 3, 1, true);
    const at = life.cylinders.slice();
    seen(life, 1, 1, true);
    expect(life.cylinders).toEqual(at);
    life.dispose();
  });

  it('startles one that is clicked, and those an ant comes to', () => {
    let trodden = 0;
    const life = new ForestLife(
      () => 0,
      null,
      () => trodden,
    );
    life.settle(4, { ...noHomes(), open: homes });
    const crickets = seen(life, 3);
    expect(new Set(crickets)).toEqual(new Set(['bushCricket']));
    const at = (k: number) => life.cylinders[k * UPRIGHT_FLOATS] ?? 0;
    const before = crickets.map((_, k) => at(k));
    life.startleAt(0);
    seen(life, 0.7);
    expect(at(0)).not.toBe(before[0]);
    trodden = 1;
    seen(life, 8);
    expect(crickets.filter((_, k) => at(k) !== before[k]).length).toBe(crickets.length);
    life.dispose();
  });

  it('hangs nothing in the air where all is to be calm', () => {
    const life = new ForestLife(() => 0, null);
    life.settle(4, { ...noHomes(), water: homes });
    expect(seen(life, 3)).toContain('dragonfly');
    expect(seen(life, 3, 1, true)).toEqual([]);
    life.dispose();
  });
});
