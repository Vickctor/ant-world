import { type RoamArea, SpikeAnts } from '@app/spike/SpikeAnts';
import { SeededRng } from '@domain/core/SeededRng';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from '@view3d/crowd/AntCrowdView';
import { bakePlaceholderClips, rotate } from '@view3d/crowd/syntheticClips';
import { describe, expect, it } from 'vitest';

const AREA: RoamArea = { minX: -50, maxX: 50, minY: 0, maxY: 40, minZ: 0, maxZ: 2 };
const TABLE = bakePlaceholderClips();
const COUNT = 64;

function run(seed: number, steps: number): Float32Array {
  const ants = new SpikeAnts(COUNT, AREA, { table: TABLE, scale: 1.33 }, new SeededRng(seed));
  const instances = new Float32Array(COUNT * CROWD_FLOATS_PER_ANT);
  for (let i = 0; i < steps; i++) ants.update(1 / 60, instances);
  return instances;
}

describe('SpikeAnts', () => {
  const instances = run(1, 600);

  it('keeps every ant inside the roaming area', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = i * CROWD_FLOATS_PER_ANT;
      expect(instances[o]).toBeGreaterThanOrEqual(AREA.minX);
      expect(instances[o]).toBeLessThanOrEqual(AREA.maxX);
      expect(instances[o + 1]).toBeGreaterThanOrEqual(AREA.minY);
      expect(instances[o + 1]).toBeLessThanOrEqual(AREA.maxY);
      expect(instances[o + 2]).toBeGreaterThanOrEqual(AREA.minZ);
      expect(instances[o + 2]).toBeLessThanOrEqual(AREA.maxZ);
    }
  });

  it('turns ants with a unit quaternion: forward and up in the slice plane, left facing ±z', () => {
    for (let i = 0; i < COUNT; i++) {
      const o = i * CROWD_FLOATS_PER_ANT;
      const q = Array.from(instances.subarray(o + 4, o + 8));
      expect(Math.hypot(...q)).toBeCloseTo(1, 5);
      const forward = rotate(q, [0, 0, 1]);
      const up = rotate(q, [0, 1, 0]);
      const left = rotate(q, [1, 0, 0]);
      expect(forward[2]).toBeCloseTo(0, 5);
      expect(up[2]).toBeCloseTo(0, 5);
      expect(Math.abs(left[2] ?? 0)).toBeCloseTo(1, 5);
    }
  });

  it('plays frames of the walk and idle clips with a valid blend', () => {
    const { walk, idle } = TABLE.clips;
    const inClip = (frame: number) =>
      (frame >= walk.start && frame < walk.start + walk.frames) ||
      (frame >= idle.start && frame < idle.start + idle.frames);
    for (let i = 0; i < COUNT; i++) {
      const o = i * CROWD_FLOATS_PER_ANT;
      expect(inClip(instances[o + 8] ?? -1)).toBe(true);
      expect(inClip(instances[o + 9] ?? -1)).toBe(true);
      expect(instances[o + 10]).toBeGreaterThanOrEqual(0);
      expect(instances[o + 10]).toBeLessThanOrEqual(1);
    }
  });

  it('is deterministic per seed', () => {
    expect(run(1, 600)).toEqual(instances);
    expect(run(2, 600)).not.toEqual(instances);
  });

  it('writes a look for every ant', () => {
    const ants = new SpikeAnts(COUNT, AREA, { table: TABLE, scale: 1 }, new SeededRng(3));
    const looks = new Uint8Array(COUNT * CROWD_LOOK_BYTES);
    ants.writeLooks(looks);
    const warm = Array.from({ length: COUNT }, (_, i) => looks[i * CROWD_LOOK_BYTES]).filter(
      (v) => v === 255,
    );
    expect(warm.length).toBeGreaterThan(0);
    expect(warm.length).toBeLessThan(COUNT / 3);
  });
});
