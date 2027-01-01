import { FoodPins } from '@app/scene/FoodPins';
import { GardenPicks } from '@app/scene/GardenPicks';
import type { FoodItemInfo } from '@application/SimulationPort';
import type { FoodKind } from '@domain/world/FoodItem';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { MARK_HEAD } from '@view3d/garden/pinShapes';
import { InstancedMesh, PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const HEIGHT_PX = 800;
const GROUND_MM = 4;
const FRUIT_MM = 10;

const loader = {
  get: () => ({ data: { size: [FRUIT_MM, FRUIT_MM, FRUIT_MM] } }),
} as unknown as AssetLoader;

function piece(id: number, kind: FoodKind, x: number, more: Partial<FoodItemInfo> = {}) {
  const item = {
    id,
    kind,
    x,
    z: 0,
    scale: 1,
    yaw: 0,
    left: 1,
    size: 1,
    spoiled: false,
    rotting: false,
  };
  return { ...item, ...more };
}

function setup(items: readonly FoodItemInfo[]) {
  const pins = new FoodPins(loader, () => GROUND_MM);
  const camera = new PerspectiveCamera(40, 1.6, 1, 50_000);
  camera.position.set(0, 1_500, 1_500);
  camera.lookAt(0, 0, 0);
  pins.sync({ version: 1, items });
  pins.place(camera, HEIGHT_PX);
  /** The middle of the pin's head over a whole piece at (x, 0). */
  const head = (x: number): [number, number] => {
    const at = new Vector3(x, GROUND_MM + FRUIT_MM, 0).project(camera);
    return [at.x, at.y + (MARK_HEAD.atPx * 2) / HEIGHT_PX];
  };
  const mesh = pins.object.children.find((child) => child instanceof InstancedMesh);
  return { pins, camera, head, shown: () => mesh?.count ?? 0 };
}

describe('FoodPins (M8-18)', () => {
  it("marks the plants' food only, and not what is spoiled or eaten", () => {
    const { pins, shown, head } = setup([
      piece(1, 'raspberry', 0),
      piece(2, 'acorn', 200),
      piece(3, 'seeds', 400, { rotting: true }),
      piece(4, 'insect', 600),
      piece(5, 'water', 800),
      piece(6, 'resin', -200),
      piece(7, 'bilberry', -400, { spoiled: true }),
      piece(8, 'sloe', -600, { left: 0 }),
    ]);
    expect(shown()).toBe(3);
    expect(pins.pick(...head(600))).toBeNull();
    pins.dispose();
  });

  it('is clicked by its head, over the top of the piece, and gives where it lies', () => {
    const { pins, head } = setup([piece(1, 'raspberry', 0), piece(2, 'acorn', 200)]);
    expect([...(pins.pick(...head(200)) ?? [])]).toEqual([200, 0]);
    const [x, y] = head(0);
    expect(pins.pick(x, y + 0.1)).toBeNull();
    pins.dispose();
  });

  it('goes with the food, and shows none without a camera', () => {
    const { pins, camera, head, shown } = setup([piece(1, 'raspberry', 0)]);
    pins.place(null, HEIGHT_PX);
    expect(shown()).toBe(0);
    pins.sync(null);
    pins.place(camera, HEIGHT_PX);
    expect(shown()).toBe(0);
    expect(pins.pick(...head(0))).toBeNull();
    pins.dispose();
  });
});

describe('GardenPicks (M8-18)', () => {
  const picks = (insectPin: number, fruit: boolean, visible: 'garden' | 'slice' = 'garden') =>
    new GardenPicks({
      nearMm: 1_000,
      root: { camera: new PerspectiveCamera(), viewportHeight: HEIGHT_PX },
      switcher: { switching: false, visible },
      garden: {
        pickGround: (_camera, _x, _y, out) => {
          out.set([1, 2]);
          return true;
        },
        pickThing: () => 'tree',
        pickFlag: () => 1,
      },
      stalks: { pick: () => 5 },
      prey: { pick: () => 9, pickMark: () => insectPin, reach: 1 },
      food: { pick: () => (fruit ? Float32Array.of(30, 40) : null), reach: 1 },
    });
  const all = (p: GardenPicks) => [
    p.prey(0, 0, false),
    [...(p.ground(0, 0, false) ?? [])],
    p.thing(0, 0, false),
    p.plant(0, 0),
    p.flag(0, 0),
  ];

  it("lets a fruit's pin mean the fruit, over whatever is behind it", () => {
    const p = picks(-1, true);
    expect(p.pinned(0, 0)).toBe(true);
    expect(all(p)).toEqual([-1, [30, 40], null, -1, null]);
    expect([...(p.ground(0, 0, true) ?? [])]).toEqual([1, 2]);
  });

  it("puts an insect's pin before a fruit's", () => {
    expect(all(picks(9, true))).toEqual([9, [1, 2], null, -1, null]);
  });

  it('finds what is there without a pin, and nothing in the nest', () => {
    expect(all(picks(-1, false))).toEqual([9, [1, 2], 'tree', 5, 1]);
    expect(all(picks(-1, false, 'slice'))).toEqual([-1, [], null, -1, null]);
  });
});
