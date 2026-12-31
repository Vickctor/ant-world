import { RoamerLayer, yawAt } from '@app/scene/animal/RoamerLayer';
import type { RoamerInfo } from '@application/birdInfo';
import { SightingController } from '@application/controllers/SightingController';
import type { RoamAct, RoamVisit } from '@domain/roam/RoamVisit';
import { describe, expect, it, vi } from 'vitest';

const act = (deed: RoamAct['deed'], startMs: number, endMs: number, way: number[]): RoamAct => {
  const [fromX = 0, fromZ = 0, x = fromX, z = fromZ] = way;
  return { deed, startMs, endMs, fromX, fromZ, x, z };
};
const visit: RoamVisit = {
  ...{ id: 1, kind: 'squirrel', arrivesAt: 0, lengthMs: 9_000, seed: 5 },
  acts: [
    act('go', 0, 3_000, [0, -900, 0, 0]),
    act('search', 3_000, 6_000, [0, 0]),
    act('go', 6_000, 9_000, [0, 0, 900, 0]),
  ],
};

const scene = () => {
  const clock = { ms: 0 };
  const info: RoamerInfo = { visit, beganAtSimMs: 0 };
  const there: { info: RoamerInfo | null } = { info };
  const sighting = new SightingController({ lookAt: vi.fn() });
  const heard = vi.fn();
  sighting.onSound(heard);
  const stir = vi.fn();
  const veil = { over: <T>(colour: T) => colour };
  const layer = new RoamerLayer(() => 0, veil, { stir }, false);
  layer.sync({ info: () => there.info, simMs: () => clock.ms, sighting });
  const at = (ms: number) => {
    clock.ms = ms;
    layer.update();
    return layer.shown && { x: Math.round(layer.shown.x), z: Math.round(layer.shown.z) };
  };
  return { layer, at, there, heard, stir };
};

describe('RoamerLayer (MV-05)', () => {
  it('draws the animal where the visit says, treading the grass, and then no more', () => {
    const { layer, at, stir } = scene();
    expect(at(1_500)).toEqual({ x: 0, z: -450 });
    expect(stir).toHaveBeenCalled();
    expect(at(4_000)).toEqual({ x: 0, z: 0 });
    expect(at(7_500)).toEqual({ x: 450, z: 0 });
    expect(layer.sight).toMatchObject({ kind: 'squirrel', danger: false });
    expect(at(9_000)).toBeNull();
    expect(layer.sight).toBeNull();
  });

  it('is heard in the litter only while it searches', () => {
    const { at, heard } = scene();
    at(1_500);
    expect(heard).not.toHaveBeenCalled();
    at(4_000);
    at(4_600);
    expect(heard).toHaveBeenCalledWith('rustle');
  });

  it('sends the camera ahead of it, but not after it as it leaves', () => {
    const { layer, at } = scene();
    at(1_000);
    expect(layer.sight?.goes).toEqual({ x: 0, z: 0 });
    at(7_500);
    expect(layer.sight?.goes.x).toBeCloseTo(450, 0);
  });

  it('shows a visit once begun to its end, though the rules are done with it', () => {
    const { layer, at, there } = scene();
    at(8_000);
    there.info = null;
    layer.sync({
      ...{ info: () => null, simMs: () => 8_000 },
      sighting: new SightingController({ lookAt: vi.fn() }),
    });
    expect(layer.sight).not.toBeNull();
  });

  it('faces its way, and turns into the next one without a jump', () => {
    expect(yawAt(visit, 1_000)).toBeCloseTo(0, 6);
    expect(yawAt(visit, 5_000)).toBeCloseTo(0, 6);
    expect(yawAt(visit, 8_900)).toBeCloseTo(Math.PI / 2, 6);
    for (let ms = 0; ms < 9_000; ms += 16) {
      expect(Math.abs(yawAt(visit, ms + 16) - yawAt(visit, ms))).toBeLessThan(0.12);
    }
  });
});
