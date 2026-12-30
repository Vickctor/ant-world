import { ChamberSignPlacer, type SignedNest } from '@app/scene/ChamberSignPlacer';
import type { ChambersInfo } from '@application/chamberInfo';
import { ChamberController } from '@application/controllers/ChamberController';
import { SettingsController } from '@application/controllers/SettingsController';
import type { SimulationPort } from '@application/SimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { PerspectiveCamera } from '@view3d/gfx/three';
import { describe, expect, it, vi } from 'vitest';

const MIDDLE = NEST_SLICE.widthVoxels / 2 - 0.5;

function setup() {
  const info = {
    chambers: [
      { id: 0, x: MIDDLE, y: 40, radiusX: 6, radiusY: 3, food: null, young: {} },
      { id: 1, x: MIDDLE + 40, y: 40, radiusX: 6, radiusY: 2, food: {}, young: null },
    ],
  } as unknown as ChambersInfo;
  const port = { query: () => info } as unknown as SimulationPort;
  const controller = new ChamberController(port, new SettingsController(port, null));
  controller.setAllSigns(true);
  const placer = new ChamberSignPlacer(controller, () => info);
  placer.resize(1000, 500);
  const camera = new PerspectiveCamera(30, 2, 1, 5000);
  // Square on, its middle at the first chamber's top.
  camera.position.set(0, 44 * NEST_SLICE.voxelMm, 500);
  const rig = { focusToward: vi.fn(), zoomToward: vi.fn() };
  const nest = (shown = true): SignedNest => ({ camera, rig, shown });
  return { controller, placer, rig, nest };
}

describe('the signs over the chambers', () => {
  it('stand over their chambers, and go when the nest is out of sight', () => {
    const { controller, placer, nest } = setup();
    const placed = vi.fn();
    controller.signs.of(0).attach(placed);
    placer.frame(0.1, nest());
    const [x, y, visible] = placed.mock.lastCall ?? [];
    expect([x, y]).toEqual([expect.closeTo(500, 3), expect.closeTo(250, 3)]);
    expect(visible).toBe(true);
    placer.frame(0.1, nest(false));
    expect(placed).toHaveBeenLastCalledWith(0, 0, false);
    expect(placer.pick(0, 0.05)).toBeNull();
  });

  it('are picked where they are drawn, a finger from a little farther', () => {
    const { placer, nest } = setup();
    placer.frame(0.1, nest());
    expect(placer.pick(0, 0.05)).toBe(0);
    expect(placer.pick(0, -0.05)).toBeNull();
    expect(placer.pick(0, 0.4)).toBeNull();
    expect(placer.pick(0.077, 0.05)).toBeNull();
    expect(placer.pick(0.077, 0.05, 2)).toBe(0);
  });

  it('are only over the open chamber, unless all are asked for', () => {
    const { controller, placer, nest } = setup();
    controller.setAllSigns(false);
    placer.frame(0.1, nest());
    expect(placer.pick(0, 0.05)).toBeNull();
    controller.open(0);
    expect(placer.pick(0, 0.05)).toBe(0);
    controller.open(1);
    expect(placer.pick(0, 0.05)).toBeNull();
  });

  it('lead the camera to the chamber asked for, once', () => {
    const { controller, placer, rig, nest } = setup();
    controller.show(1);
    // Not before the nest is in sight.
    placer.frame(0.5, nest(false));
    expect(controller.toShow).toBe(1);
    placer.frame(0.5, nest());
    expect(rig.focusToward).toHaveBeenCalledWith(80, 81, expect.any(Number));
    placer.frame(0.5, nest());
    expect(controller.toShow).toBeNull();
    placer.frame(0.5, nest());
    expect(rig.focusToward).toHaveBeenCalledTimes(1);
  });
});
