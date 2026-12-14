import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import type { GardenPlant } from '@domain/world/GardenBlueprint';
import { APHID_SEAT_FLOATS, PlantStem } from '@domain/world/PlantStem';
import { type PlantGround, pathLeafTip } from '@domain/world/PlantWay';
import { describe, expect, it } from 'vitest';

const SHAPE = PLANT_SHAPES.dandelion;
const FLAT: PlantGround = {
  heightAt: () => 0,
  normalAt: (_x, _z, out, offset = 0) => out.set([0, 1, 0], offset),
};
const PLANT: GardenPlant = { kind: 'dandelion', x: 0, z: 0, radiusMm: 48, yaw: 0 };
/** The model stands on the lowest ground under it, a little below the flat ground's level. */
const BASE_Y = -0.2;

/** The plant at the origin, unturned: its path leaf points along −x, the way starts at −52. */
function stem(plant = PLANT, ground = FLAT): PlantStem {
  const tip = pathLeafTip(plant, SHAPE);
  const away = Math.hypot(tip.x - plant.x, tip.z - plant.z);
  const start = {
    x: plant.x + ((tip.x - plant.x) / away) * 52,
    y: 0,
    z: plant.z + ((tip.z - plant.z) / away) * 52,
  };
  return new PlantStem(plant, SHAPE, ground, BASE_Y, start);
}

const out = new Float32Array(APHID_SEAT_FLOATS);

describe('PlantStem', () => {
  it("finds the path leaf's tip by the plant's place and yaw", () => {
    const tip = SHAPE.pathLeaf.offsetMm + SHAPE.pathLeaf.lengthMm;
    expect(pathLeafTip(PLANT, SHAPE).x).toBeCloseTo(-tip, 9);
    expect(pathLeafTip(PLANT, SHAPE).z).toBeCloseTo(0, 9);
    // A quarter turn about +y sends model −x to world +z.
    const turned = pathLeafTip({ ...PLANT, x: 10, z: 20, yaw: Math.PI / 2 }, SHAPE);
    expect(turned.x).toBeCloseTo(10, 9);
    expect(turned.z).toBeCloseTo(20 + tip, 9);
  });

  it('runs from the ground over the leaf and up the stalk to below the flower', () => {
    const s = stem();
    s.surfacePoint(0, 0, out, 0);
    expect(out[0]).toBeCloseTo(-52, 5);
    expect(out[1]).toBeCloseTo(0, 5);
    expect(out[2]).toBeCloseTo(0, 5);
    expect(s.stalkStartMm).toBeGreaterThan(45);
    expect(s.onStalk(s.stalkStartMm - 1)).toBe(false);
    expect(s.onStalk(s.stalkStartMm + 1)).toBe(true);
    // The top of the way: up to four millimetres below the stalk's end, under the flower
    // head (the last sample below that).
    const top = SHAPE.stalk.points[3][2] - 4;
    expect(s.heightAt(s.lengthMm)).toBeLessThanOrEqual(top);
    expect(s.heightAt(s.lengthMm)).toBeGreaterThan(top - 2);
    // The aphids' stretch of the stalk.
    expect(s.heightAt(s.aphidsFromMm)).toBeCloseTo(SHAPE.aphidsMm[0], 1);
    expect(s.heightAt(s.aphidsToMm)).toBeCloseTo(SHAPE.aphidsMm[1], 1);
  });

  it('lies on the leaf along its midrib, and around the stalk at its radius', () => {
    const s = stem();
    const leaf = SHAPE.pathLeaf;
    // Halfway along the leaf: the arch's top, plus the leaf's thickness, facing up.
    const half = leaf.offsetMm + leaf.lengthMm / 2;
    const pos = Float32Array.of(-half, 6, 0);
    const up = new Float32Array(3);
    s.conform(pos, 0, up, 0);
    expect(pos[0]).toBeCloseTo(-half, 0);
    expect(pos[1]).toBeCloseTo(BASE_Y + leaf.liftMm[0] + leaf.liftMm[1] / 4 + leaf.thicknessMm, 1);
    expect(up[1]).toBeCloseTo(1, 3);
    // On the stalk, every way round: as far from the axis as its radius, up pointing out.
    const at = (s.aphidsFromMm + s.aphidsToMm) / 2;
    const axis = new Float32Array(6);
    for (let k = 0; k < 8; k++) {
      s.surfacePoint(at, (k * Math.PI) / 4, out, 0);
      s.surfacePoint(at, 0, axis, 0);
      const radius = Math.hypot((out[0] ?? 0) - stalkX(s, at), (out[2] ?? 0) - stalkZ(s, at));
      expect(radius).toBeGreaterThan(1.2);
      expect(radius).toBeLessThan(1.7);
      expect(Math.abs(out[4] ?? 1)).toBeLessThan(0.1);
      expect(Math.hypot(out[3] ?? 0, out[4] ?? 0, out[5] ?? 0)).toBeCloseTo(1, 5);
    }
  });

  it('keeps an ant on the surface: a point near the stalk moves onto it', () => {
    const s = stem();
    const at = (s.aphidsFromMm + s.aphidsToMm) / 2;
    s.surfacePoint(at, Math.PI / 2, out, 0);
    const pos = Float32Array.of((out[0] ?? 0) * 1.5, out[1] ?? 0, (out[2] ?? 0) + 0.7);
    const up = new Float32Array(3);
    s.conform(pos, 0, up, 0);
    const radius = Math.hypot((pos[0] ?? 0) - stalkX(s, at), (pos[2] ?? 0) - stalkZ(s, at));
    expect(radius).toBeGreaterThan(1.2);
    expect(radius).toBeLessThan(1.7);
    expect(Math.abs(up[1] ?? 1)).toBeLessThan(0.1);
    // Above the leaf it lands on the leaf, within reach of the midrib.
    const over = Float32Array.of(-30, 6, 3);
    s.conform(over, 0, up, 0);
    expect(Math.abs((over[0] ?? 0) + 30)).toBeLessThan(0.5);
    expect(over[2]).toBeCloseTo(1.4, 3);
    expect(over[1]).toBeGreaterThan(BASE_Y);
    expect(over[1]).toBeLessThan(BASE_Y + 3);
    expect(up[1]).toBeGreaterThan(0.9);
  });

  it('stands on the ground where the ground is higher than the flat leaf', () => {
    const hill: PlantGround = {
      heightAt: (x) => (x < -20 ? 30 : 0),
      normalAt: (_x, _z, o, offset = 0) => o.set([0, 1, 0], offset),
    };
    const s = stem(PLANT, hill);
    s.surfacePoint(52 - 40, 0, out, 0);
    expect(out[1]).toBe(30);
  });

  it('seats the aphids on the stalk among the lanes, filling from below the flower down', () => {
    const s = stem();
    expect(s.seatCount).toBeGreaterThan(60);
    const heights: number[] = [];
    for (let k = 0; k < s.seatCount; k++) {
      s.aphidSeat(k, out, 0);
      const y = (out[1] ?? 0) - BASE_Y;
      expect(y).toBeGreaterThan(SHAPE.aphidsMm[0] - 1);
      expect(y).toBeLessThan(SHAPE.aphidsMm[1] + 1);
      expect(Math.hypot(out[3] ?? 0, out[4] ?? 0, out[5] ?? 0, out[6] ?? 0)).toBeCloseTo(1, 5);
      heights.push(y);
    }
    const first = heights.slice(0, 12).reduce((a, b) => a + b, 0) / 12;
    const last = heights.slice(-12).reduce((a, b) => a + b, 0) / 12;
    expect(first).toBeGreaterThan(last + 20);
  });

  it('turns its seats so the back faces away from the stalk', () => {
    const s = stem();
    s.aphidSeat(0, out, 0);
    const [qx, qy, qz, qw] = [out[3] ?? 0, out[4] ?? 0, out[5] ?? 0, out[6] ?? 1];
    // The model's up (+y) turned by the seat: away from the axis, level.
    const upX = 2 * (qx * qy - qw * qz);
    const upY = 1 - 2 * (qx * qx + qz * qz);
    const upZ = 2 * (qy * qz + qw * qx);
    const y = (out[1] ?? 0) - BASE_Y;
    const at = s.aphidsFromMm + ((s.aphidsToMm - s.aphidsFromMm) * (y - 46)) / (97 - 46);
    const outX = (out[0] ?? 0) - stalkX(s, at);
    const outZ = (out[2] ?? 0) - stalkZ(s, at);
    const l = Math.hypot(outX, outZ);
    expect((upX * outX + upZ * outZ) / l).toBeGreaterThan(0.95);
    expect(Math.abs(upY)).toBeLessThan(0.1);
  });
});

/** The stalk's axis at `s` mm along the way, as the mean of points round it. */
function stalkX(stem: PlantStem, s: number): number {
  return axisMean(stem, s, 0);
}

function stalkZ(stem: PlantStem, s: number): number {
  return axisMean(stem, s, 2);
}

function axisMean(stem: PlantStem, s: number, k: number): number {
  const p = new Float32Array(6);
  let sum = 0;
  for (let a = 0; a < 4; a++) {
    stem.surfacePoint(s, (a * Math.PI) / 2, p, 0);
    sum += p[k] ?? 0;
  }
  return sum / 4;
}
