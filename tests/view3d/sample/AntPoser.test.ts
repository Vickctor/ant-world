import { type Matrix4, Vector3 } from '@view3d/gfx/three';
import { AntPath, pathPlace } from '@view3d/sample/AntPath';
import { AntPoser } from '@view3d/sample/AntPoser';
import { type AntPart, LEG_LENGTHS, LEG_PAIRS } from '@view3d/sample/antParts';
import { WALKWAYS } from '@view3d/sample/colonyPlan';
import { gardenY, nestZ } from '@view3d/sample/stage';
import { describe, expect, it } from 'vitest';

const path = new AntPath(WALKWAYS[0]?.points ?? [], 2.1);

/** The posed parts of an ant `walked` mm along the trail. */
function pose(walked: number): Map<AntPart, Matrix4[]> {
  const parts = new Map<AntPart, Matrix4[]>();
  const place = path.at(walked, false, pathPlace());
  new AntPoser().pose(
    { place, walked, walking: true, time: 1, phase: 0, scale: 1, queen: false },
    (part, matrix) => parts.set(part, [...(parts.get(part) ?? []), matrix.clone()]),
  );
  return parts;
}

/** Height of a point above the nearest of the two grounds. */
function above(p: Vector3): number {
  return Math.min(Math.abs(p.y - gardenY(p.x, p.z)), Math.abs(p.z - nestZ(p.x, p.y)));
}

describe('AntPath', () => {
  it('stays on the ground from the grass to the queen', () => {
    const place = pathPlace();
    for (let s = 0; s < path.length; s += 3) {
      path.at(s, false, place);
      expect(place.normal.length()).toBeCloseTo(1, 3);
      expect(place.forward.dot(place.normal)).toBeCloseTo(0, 3);
    }
  });
});

describe('AntPoser', () => {
  it('poses the trunk once and every limb part on both sides', () => {
    const parts = pose(40);
    expect(parts.size).toBe(18);
    for (const [part, matrices] of parts) {
      expect(matrices.length, part).toBe(['mesosoma', 'head', 'gaster'].includes(part) ? 1 : 2);
    }
  });

  it('keeps most feet on the ground at every moment of the walk', () => {
    for (let walked = 40; walked < 46; walked += 0.5) {
      const parts = pose(walked);
      let standing = 0;
      for (const pair of LEG_PAIRS) {
        for (const matrix of parts.get(`${pair}_tarsus`) ?? []) {
          const tip = new Vector3(0, 0, LEG_LENGTHS[pair].tarsus).applyMatrix4(matrix);
          if (above(tip) < 0.15) standing++;
        }
      }
      expect(standing, `at ${walked} mm`).toBeGreaterThanOrEqual(3);
    }
  });
});
