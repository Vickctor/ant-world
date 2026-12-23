import { Crawlers } from '@app/touch/Crawlers';
import { LooseThings } from '@app/touch/LooseThings';
import { ANT_TOUCH } from '@content/balance/antTouch';
import { describe, expect, it } from 'vitest';

const GROUND = { floorAt: () => 0, underAt: () => 0, sheltered: () => false, blocked: () => false };
const DT = 1 / 60;

describe('the loose things about the player ant (M9-08)', () => {
  it('lie about her wherever she goes', () => {
    const loose = new LooseThings(GROUND, () => true);
    loose.step(DT, 0, 0);
    const lying = () => loose.list.filter(({ here }) => here > 0);
    expect(lying()).toHaveLength(loose.list.length - ANT_TOUCH.bits);
    for (let k = 0; k < 600; k++) loose.step(DT, k, 0);
    for (const { x, z } of lying()) {
      expect(Math.hypot(x - 599, z)).toBeLessThan(ANT_TOUCH.about.farMm + 7);
    }
  });

  it('a kind out of its time does not come', () => {
    const loose = new LooseThings(GROUND, (kind) => kind !== 'drop');
    loose.step(DT, 0, 0);
    expect(loose.list.some(({ kind, here }) => kind === 'drop' && here > 0)).toBe(false);
  });

  it('are pushed out of her way, and what she held falls and lies still', () => {
    const loose = new LooseThings(GROUND, () => true);
    loose.step(DT, 0, 0);
    const [first] = loose.list;
    if (!first) throw new Error('a thing expected');
    Object.assign(first, { x: 0.5, z: 0 });
    for (let k = 0; k < 60; k++) loose.step(DT, 0, 0);
    expect(Math.hypot(first.x, first.z)).toBeGreaterThanOrEqual(ANT_TOUCH.motion.bodyMm);

    loose.held = first;
    first.y = 3;
    loose.toss(first, [18, 8, 0]);
    expect(loose.held).toBeNull();
    for (let k = 0; k < 240; k++) loose.step(DT, -40, 0);
    expect(first.moving).toBe(false);
    expect(first.y).toBeLessThan(1);
  });

  it('a bitten off bit never takes the place of the one she holds', () => {
    const loose = new LooseThings(GROUND, () => true);
    const held = loose.breakOff('chip', 1, [0, 1, 0], [0, 0, 0]);
    loose.held = held;
    for (let k = 0; k < ANT_TOUCH.bits * 2; k++) {
      expect(loose.breakOff('flake', 1, [0, 1, 0], [0, 0, 0])).not.toBe(held);
    }
  });
});

describe('the small animals of the soil (M9-08)', () => {
  const settled = () => {
    const crawlers = new Crawlers(GROUND);
    crawlers.step(DT, 0, 0, true);
    return crawlers;
  };
  const one = (crawlers: Crawlers, kind: string) => {
    const each = crawlers.list.find((crawler) => crawler.kind === kind);
    if (!each) throw new Error(`a ${kind} expected`);
    return each;
  };

  it('stay away in the cold', () => {
    const crawlers = new Crawlers(GROUND);
    crawlers.step(DT, 0, 0, false);
    expect(crawlers.list.every(({ here }) => here === 0)).toBe(true);
  });

  it('a touched springtail leaps away and lands', () => {
    const crawlers = settled();
    const tail = one(crawlers, 'springtail');
    Object.assign(tail, { x: 20, z: 0, y: 0 });
    crawlers.startle(tail, 17, 0);
    for (let k = 0; k < 90; k++) crawlers.step(DT, 0, 0, true);
    expect(tail.leaping).toBe(false);
    expect(tail.x).toBeGreaterThan(30);
  });

  it('a woodlouse rolls up before her, is pushed, never walked through, and unrolls', () => {
    const crawlers = settled();
    const louse = one(crawlers, 'woodlouse');
    Object.assign(louse, { x: 12, z: 0, walks: false, mindS: 60 });
    for (let k = 0; k < 120; k++) {
      crawlers.step(DT, k / 10, 0, true);
      expect(Math.hypot(louse.x - k / 10, louse.z)).toBeGreaterThan(4);
    }
    expect(louse.ballS).toBeGreaterThan(0);
    for (let k = 0; k < 600; k++) crawlers.step(DT, -60, 0, true);
    expect(louse.ballS).toBeLessThanOrEqual(0);
  });
});
