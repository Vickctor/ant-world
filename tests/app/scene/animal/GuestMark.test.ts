import { GuestMark, type GuestSight } from '@app/scene/animal/GuestMark';
import { SightingController } from '@application/controllers/SightingController';
import { PerspectiveCamera } from '@view3d/gfx/three';
import { describe, expect, it, vi } from 'vitest';

const camera = new PerspectiveCamera(50, 1, 1, 10_000);
camera.position.set(0, 0, 500);
camera.updateMatrixWorld(true);
const toad = (x: number, z = 0): GuestSight => ({
  ...{ kind: 'toad', danger: true, at: { x, y: 0, z }, goes: { x, z } },
});

const setup = () => {
  const lookAt = vi.fn();
  const sighting = new SightingController({ lookAt });
  const edge = vi.fn();
  sighting.attachEdge(edge);
  const mark = new GuestMark();
  const out = () => edge.mock.lastCall?.[2];
  return { sighting, lookAt, mark, edge, out };
};

describe('GuestMark (MV-05)', () => {
  it('points at an animal out of the view, and not at one in it, nor from an ant’s eye', () => {
    const { sighting, mark, out } = setup();
    mark.sync(sighting, toad(900));
    mark.update(sighting, toad(900), camera, false);
    expect(out()).toBe(true);
    mark.update(sighting, toad(10), camera, false);
    expect(out()).toBe(false);
    mark.update(sighting, toad(0, 900), camera, false);
    expect(out()).toBe(true);
    mark.update(sighting, toad(900), camera, true);
    expect(out()).toBe(false);
  });

  it('points up from the nest, and to nothing where there is none', () => {
    const { sighting, mark, edge } = setup();
    mark.sync(sighting, toad(900));
    expect(edge).toHaveBeenLastCalledWith(0, -2, true);
    mark.sync(sighting, null);
    expect(edge).toHaveBeenLastCalledWith(0, -2, false);
  });

  it('takes the camera to where the animal is going to be', () => {
    const { sighting, mark, lookAt } = setup();
    mark.sync(sighting, { ...toad(900), goes: { x: 7, z: 8 } });
    sighting.look();
    expect(lookAt).toHaveBeenCalledExactlyOnceWith(7, 8, expect.any(Number));
  });
});
