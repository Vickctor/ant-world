import { type ClumpSpot, clumpCover, gatherTuft } from '@view3d/garden/grassClumps';
import { describe, expect, it } from 'vitest';

const HALF = 300;
const STEP = 6;

describe('the grass clumps', () => {
  it('stand on the covered ground, not in the lanes', () => {
    const spot: ClumpSpot = { x: 0, z: 0, height: 1 };
    let inLane = 0;
    let all = 0;
    for (let x = -HALF; x < HALF; x += STEP) {
      for (let z = -HALF; z < HALF; z += STEP) {
        gatherTuft(x, z, spot);
        all++;
        if (clumpCover(spot.x, spot.z) < 0.2) inLane++;
        expect(spot.height).toBeGreaterThan(0.3);
        expect(spot.height).toBeLessThan(1.5);
      }
    }
    // A few stray at the rims: the cover follows the outline only roughly.
    expect(inLane / all).toBeLessThan(0.12);
  });

  it('leave lanes that join up from one side to the other', () => {
    const side = (2 * HALF) / STEP;
    const free = (i: number, j: number) => clumpCover(i * STEP - HALF, j * STEP - HALF) < 0.5;
    const seen = new Set<number>();
    const queue: number[] = [];
    const visit = (i: number, j: number) => {
      const key = j * side + i;
      if (i < 0 || j < 0 || i >= side || j >= side || seen.has(key) || !free(i, j)) return;
      seen.add(key);
      queue.push(key);
    };
    for (let i = 0; i < side; i++) visit(i, 0);
    for (const key of queue) {
      const i = key % side;
      const j = Math.floor(key / side);
      visit(i + 1, j);
      visit(i - 1, j);
      visit(i, j + 1);
      visit(i, j - 1);
    }
    expect([...seen].some((key) => Math.floor(key / side) === side - 1)).toBe(true);
    let lanes = 0;
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) if (free(i, j)) lanes++;
    expect(seen.size / lanes).toBeGreaterThan(0.95);
    expect(lanes / side ** 2).toBeGreaterThan(0.35);
    expect(lanes / side ** 2).toBeLessThan(0.75);
  });
});
