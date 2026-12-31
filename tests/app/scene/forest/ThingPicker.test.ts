import { ThingPicker } from '@app/scene/forest/ThingPicker';
import type { ThingSpots } from '@app/scene/forest/thingSpots';
import { PerspectiveCamera } from '@view3d/gfx/three';
import { summerUndergrowth } from '@view3d/scene/undergrowthYear';
import { describe, expect, it } from 'vitest';

const spots: ThingSpots = {
  cylinders: Float64Array.of(0, 0, 20, -20, 40, 0, 0, 60, -20, 5),
  kinds: ['flowers', 'moss'],
  sprouts: [{ at: 0, kind: 'flower', own: 0.5 }],
};
const camera = new PerspectiveCamera(40, 1, 1, 5_000);
camera.position.set(0, 300, 300);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

describe('ThingPicker (M7-04)', () => {
  const cylinders = new Float64Array(5);
  const startled: number[] = [];
  const life = {
    cylinders,
    kindAt: (k: number) => (k === 0 && cylinders[2] ? 'snail' : null),
    startleAt: (k: number) => startled.push(k),
  } as const;
  const picker = new ThingPicker(spots, life);
  const pick = () => picker.pick(camera, 0, 0, [0, 0]);

  it('finds a flower only while it stands, and what is behind it after', () => {
    expect(pick()).toBe('flowers');
    picker.setUndergrowth({ ...summerUndergrowth(), flower: 0.2 });
    expect(pick()).toBe('moss');
    picker.setUndergrowth(summerUndergrowth());
    expect(pick()).toBe('flowers');
  });

  it('finds the small animals where they are now', () => {
    cylinders.set([0, 60, 15, -2, 70]);
    expect(pick()).toBe('snail');
    expect(startled).toEqual([]);
    picker.pick(camera, 0, 0, [0, 0], true);
    expect(startled).toEqual([0]);
  });
});
