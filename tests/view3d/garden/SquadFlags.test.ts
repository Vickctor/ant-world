import { distancePx, farScale, SquadFlags } from '@view3d/garden/SquadFlags';
import { SQUAD_COLORS } from '@view3d/garden/squadColors';
import { PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const VIEW = { widthPx: 1_000, heightPx: 500 };

describe('SquadFlags', () => {
  it('measures how far a click is from the pole on the screen', () => {
    const foot = { x: 0, y: 0 };
    const top = { x: 0, y: 0.4 };
    expect(distancePx(foot, top, 0.02, 0.2, VIEW)).toBeCloseTo(10);
    expect(distancePx(foot, top, 0, 0.5, VIEW)).toBeCloseTo(25);
    expect(distancePx(foot, foot, 0.01, 0, VIEW)).toBeCloseTo(5);
  });

  it('is picked by its pole, and only while its squad is there', () => {
    const flags = new SquadFlags(() => 0, SQUAD_COLORS);
    const camera = new PerspectiveCamera(40, 2, 1, 5_000);
    camera.position.set(0, 200, 300);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const at = new Vector3(60, 20, 0).project(camera);
    expect(flags.pick(camera, at.x, at.y, VIEW)).toBeNull();
    flags.sync([{ slot: 2, x: 60, z: 0 }], null);
    expect(flags.pick(camera, at.x, at.y, VIEW)).toBe(2);
    expect(flags.pick(camera, at.x - 0.2, at.y, VIEW)).toBeNull();
    flags.sync([], null);
    expect(flags.pick(camera, at.x, at.y, VIEW)).toBeNull();
    flags.dispose();
  });

  it('leaves its foot to the food or plant it stands on, and is picked by its pennant', () => {
    const flags = new SquadFlags(() => 0, SQUAD_COLORS);
    const camera = new PerspectiveCamera(40, 2, 1, 5_000);
    camera.position.set(0, 200, 300);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    flags.sync([{ slot: 1, x: 0, z: 0 }], null);
    const foot = new Vector3(0, 2, 0).project(camera);
    expect(flags.pick(camera, foot.x, foot.y, VIEW)).toBeNull();
    const cloth = new Vector3(20, 35, 0).project(camera);
    expect(flags.pick(camera, cloth.x, cloth.y, VIEW)).toBe(1);
    flags.dispose();
  });

  it('grows with the distance, so it shows across the 20 m forest (M8-28)', () => {
    expect(farScale(300)).toBe(1);
    expect(farScale(14_000)).toBeCloseTo(farScale(7_000) * 2);
    const flags = new SquadFlags(() => 0, SQUAD_COLORS);
    flags.sync([{ slot: 1, x: 0, z: 0 }], null);
    flags.lookFrom(new Vector3(0, 7_000, 0));
    expect(flags.object.children[0]?.scale.x).toBeCloseTo(farScale(7_000));
    flags.dispose();
  });
});
