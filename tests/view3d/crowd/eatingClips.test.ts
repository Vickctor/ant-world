import { HUNT_BALANCE } from '@content/balance/hunt';
import { LABOR_BALANCE } from '@content/balance/labor';
import { beforeAll, describe, expect, it } from 'vitest';
import { PosedAnt } from '../../support/posedAnt';

/**
 * The worker's eating clips against the model (M8-19): the ants stand `mouthMm` from the edge
 * of the food, so that is where her jaws have to be, at the height of what lies there.
 */
const { mouthMm, biteMm, sipMm } = LABOR_BALANCE.eating;
const JAWS = ['mandible.L', 'mandible.R'];

let ant: PosedAnt;
beforeAll(async () => {
  ant = await PosedAnt.load();
});

/** The jaws' box at every frame of `clip`. */
function jaws(clip: string) {
  return Array.from({ length: ant.frames(clip) }, (_, k) => ant.box(clip, k, JAWS));
}

const ahead = (box: { max: number[] }) => box.max[2] ?? 0;
const low = (box: { min: number[] }) => box.min[1] ?? 0;
const wide = (box: { min: number[]; max: number[] }) => (box.max[0] ?? 0) - (box.min[0] ?? 0);

describe('the eating clips', () => {
  it('drinks with the mouth in the liquid all the time, a little up and down', () => {
    const all = jaws('drink');
    expect(all.length).toBeGreaterThan(0);
    for (const box of all) {
      expect(ahead(box)).toBeGreaterThan(mouthMm - sipMm / 2);
      expect(ahead(box)).toBeLessThan(mouthMm + 0.15);
      expect(low(box)).toBeLessThan(0.15);
      expect(low(box)).toBeGreaterThan(-0.2);
    }
    const heights = all.map(low);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.1);
  });

  it('bites into something solid, then tears at it, swinging the head', () => {
    const all = jaws('bite');
    const reach = all.map(ahead);
    // Its teeth reach the food at every bite and let go of the rim only as it tears.
    expect(Math.max(...reach)).toBeGreaterThan(mouthMm);
    expect(Math.max(...reach)).toBeLessThan(mouthMm + 0.15);
    expect(reach.filter((mm) => mm > mouthMm - biteMm).length).toBeGreaterThan(all.length / 2);
    const middles = all.map((box) => ((box.min[0] ?? 0) + (box.max[0] ?? 0)) / 2);
    expect(Math.max(...middles) - Math.min(...middles)).toBeGreaterThan(0.3);
    // The jaws open and shut three times before that: open, one of them points ahead.
    const bites = Math.floor(all.length * 0.6);
    const one = Array.from({ length: bites }, (_, k) => wide(ant.box('bite', k, ['mandible.L'])));
    const middle = (Math.max(...one) + Math.min(...one)) / 2;
    expect(Math.max(...one) / Math.min(...one)).toBeGreaterThan(1.2);
    expect(one.filter((mm, k) => mm < middle && (one[k - 1] ?? 0) >= middle)).toHaveLength(3);
  });

  it('fights holding on to the insect, heaving back at it, and bends the gaster under (M8-26)', () => {
    const reach = jaws('fight').map(ahead);
    // The ants stand nearer to an insect than to food, so a heave never takes the jaws off it.
    expect(Math.min(...reach)).toBeGreaterThan(HUNT_BALANCE.reachMm - 0.1);
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.15);
    const tail = Array.from({ length: ant.frames('fight') }, (_, k) =>
      low(ant.box('fight', k, ['gaster'])),
    );
    expect(Math.max(...tail) - Math.min(...tail)).toBeGreaterThan(0.15);
    expect(Math.min(...tail)).toBeGreaterThan(-0.05);
  });
});
