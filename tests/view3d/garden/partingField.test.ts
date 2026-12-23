import { PARTING_CELLS, PartingField } from '@view3d/garden/partingField';
import { describe, expect, it } from 'vitest';

const ANT = { radiusMm: 15, bareMm: 8 };
const near = { x: 1_000, y: 4, z: -500, distance: 160 };

/** The camera south of the place it looks at (+z), looking down at 45°. */
function fieldAt(focus = near): PartingField {
  const field = new PartingField();
  field.begin(focus, focus.x, focus.y + focus.distance, focus.z + focus.distance);
  return field;
}

describe('PartingField (M7-05)', () => {
  it('bows and leans the grass away from an ant, and not farther off', () => {
    const field = fieldAt();
    field.open(near.x, near.z, ANT);
    expect(field.at(near.x, near.z, 2)).toBeGreaterThan(0.8);
    expect(field.at(near.x + 9, near.z, 0)).toBeGreaterThan(0.1);
    expect(field.at(near.x - 9, near.z, 0)).toBeLessThan(-0.1);
    expect(field.at(near.x + 40, near.z, 2)).toBe(0);
  });

  it('opens a strip towards the camera, for there the blades stand before the ant', () => {
    const field = fieldAt();
    field.open(near.x, near.z, ANT);
    expect(field.at(near.x, near.z + 22, 2)).toBeGreaterThan(0.5);
    expect(field.at(near.x, near.z - 22, 2)).toBe(0);
    // Only the leaves right over the ant are seen through.
    expect(field.at(near.x, near.z, 3)).toBeGreaterThan(0.8);
    expect(field.at(near.x, near.z + 22, 3)).toBe(0);
  });

  it('is empty from far away and is written anew each frame', () => {
    const far = fieldAt({ ...near, distance: 900 });
    far.open(near.x, near.z, ANT);
    expect(far.near).toBe(0);
    expect(far.cells.every((v) => v === 0)).toBe(true);

    const field = fieldAt();
    field.open(near.x, near.z, ANT);
    field.begin(near, near.x, 200, near.z + 160);
    expect(field.cells.every((v) => v === 0)).toBe(true);
  });

  it('leaves its rim empty, so nothing bows beyond it', () => {
    const field = fieldAt();
    for (let k = -300; k <= 300; k += 10) {
      field.open(near.x + k, near.z - 240, ANT);
      field.open(near.x - 240, near.z + k, ANT);
      field.open(near.x + 239, near.z + k, ANT);
    }
    const bow = (i: number, j: number) => field.cells[(j * PARTING_CELLS + i) * 4 + 2];
    for (let k = 0; k < PARTING_CELLS; k++) {
      expect(bow(k, 0)).toBe(0);
      expect(bow(0, k)).toBe(0);
      expect(bow(PARTING_CELLS - 1, k)).toBe(0);
    }
  });
});
