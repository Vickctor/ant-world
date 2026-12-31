import { CricketEscape, leapAt } from '@app/scene/foodweb/CricketEscape';
import { mothAt, WebCatch } from '@app/scene/foodweb/WebCatch';
import { Glimpses } from '@app/scene/watch/Glimpses';
import type { WebInfo } from '@application/webInfo';
import { FOOD_WEB_BALANCE } from '@content/balance/sightings';
import type { SightingId } from '@domain/progress/Sighting';
import { describe, expect, it } from 'vitest';

const veil = { over: <T>(colour: T) => colour };
const flat = () => 0;

/** What `scene` has shown over `seconds`. */
function shownBy(scene: { glimpse(into: Glimpses): void }, step: () => void, seconds: number) {
  const seen = new Set<SightingId>();
  const glimpses = new Glimpses();
  for (let s = 0; s < seconds; s += 1 / 30) {
    step();
    glimpses.clear();
    scene.glimpse(glimpses);
    for (let k = 0; k < glimpses.count; k++) seen.add(glimpses.idAt(k) as SightingId);
  }
  return [...seen].sort();
}

describe('the cricket by the toad (MV-06)', () => {
  const { airS, sitsS, firstS, everyS } = FOOD_WEB_BALANCE.cricket;

  it('leaps in, sits, and leaps off', () => {
    expect(leapAt(-0.1)).toBeNull();
    expect(leapAt(0)).toEqual({ out: 1, highMm: 0 });
    expect(leapAt(airS / 2)?.highMm).toBeGreaterThan(100);
    expect(leapAt(airS + sitsS / 2)?.out).toBe(0);
    expect(leapAt(airS * 2 + sitsS)).toBeNull();
  });

  it('comes only while a toad sits there, and its flight is a scene', () => {
    const scene = new CricketEscape(flat, veil);
    const alone = shownBy(scene, () => scene.update(1 / 30, null), 60);
    expect(alone).toEqual([]);
    const toad = { x: 50, z: 80 };
    const seen = shownBy(scene, () => scene.update(1 / 30, toad), firstS + everyS);
    expect(seen).toEqual(['bushCricket', 'cricketEscape']);
    scene.dispose();
  });
});

describe('the cricket by the robin (MV-06)', () => {
  it('stays where it came down while the robin hops on', () => {
    const { airS, sitsS, firstS } = FOOD_WEB_BALANCE.cricket;
    const scene = new CricketEscape(flat, veil);
    const robin = { x: 50, z: 80 };
    const places: number[] = [];
    for (let s = 0; s < firstS + airS + sitsS - 0.5; s += 1 / 30) {
      robin.x += 1;
      scene.update(1 / 30, robin);
      const glimpses = new Glimpses();
      scene.glimpse(glimpses);
      if (s > firstS + airS + 0.1) places.push(scene.object.position.x);
      if (s > firstS + airS + 0.1) expect(glimpses.count).toBeGreaterThan(0);
    }
    expect(places.length).toBeGreaterThan(60);
    expect(Math.max(...places) - Math.min(...places)).toBeLessThan(1);
    scene.dispose();
  });
});

describe('the moth in the web (MV-06)', () => {
  const { firstS, strugglesS, everyS } = FOOD_WEB_BALANCE.moth;

  it('is wrapped, or gets away', () => {
    expect(mothAt(-1, false)).toBeNull();
    expect(mothAt(0, false)?.away).toBeCloseTo(1, 6);
    expect(mothAt(strugglesS + 6, false)).toMatchObject({ away: 0, wrapped: 1 });
    expect(mothAt(strugglesS + 1.6 + 1.5, true)?.away).toBeGreaterThan(0.9);
    expect(mothAt(strugglesS + 6, true)).toBeNull();
  });

  it('brings the spider to it, and back to its place', () => {
    const sent: number[] = [];
    const web: WebInfo = { id: 1, x: 100, z: 100, radiusMm: 45 } as WebInfo;
    const scene = new WebCatch(
      { sendSpider: (_x, _z, share) => void sent.push(share) },
      flat,
      veil,
    );
    scene.sync(web);
    const seen = shownBy(scene, () => scene.update(1 / 30), firstS + everyS - 1);
    expect(seen).toEqual(['webCatch']);
    expect(Math.max(...sent)).toBeGreaterThan(0.95);
    expect(sent.at(-1)).toBe(0);
    scene.sync(null);
    scene.update(1 / 30);
    scene.dispose();
  });
});
