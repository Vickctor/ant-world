import { PARTING_CELLS, PartingField } from '@view3d/garden/partingField';
import { describe, expect, it } from 'vitest';

const ANT = 8;
const near = { x: 1_000, y: 4, z: -500, distance: 160 };

function fieldAt(focus = near): PartingField {
  const field = new PartingField();
  field.begin(focus);
  return field;
}

describe('PartingField (M7-05)', () => {
  it('bares the leaves right over an ant, and none farther off', () => {
    const field = fieldAt();
    field.open(near.x, near.z, ANT);
    expect(field.at(near.x, near.z)).toBeGreaterThan(0.8);
    expect(field.at(near.x + 12, near.z)).toBe(0);
    expect(field.at(near.x, near.z + 22)).toBe(0);
  });

  it('is empty from far away and is written anew each frame', () => {
    const far = fieldAt({ ...near, distance: 900 });
    far.open(near.x, near.z, ANT);
    expect(far.near).toBe(0);
    expect(far.cells.every((v) => v === 0)).toBe(true);

    const field = fieldAt();
    field.open(near.x, near.z, ANT);
    field.begin(near);
    expect(field.cells.every((v) => v === 0)).toBe(true);
  });

  it('leaves its rim empty, so nothing is bare beyond it', () => {
    const field = fieldAt();
    for (let k = -300; k <= 300; k += 10) {
      field.open(near.x + k, near.z - 240, ANT);
      field.open(near.x - 240, near.z + k, ANT);
      field.open(near.x + 239, near.z + k, ANT);
    }
    const bare = (i: number, j: number) => field.cells[j * PARTING_CELLS + i];
    for (let k = 0; k < PARTING_CELLS; k++) {
      expect(bare(k, 0)).toBe(0);
      expect(bare(0, k)).toBe(0);
      expect(bare(PARTING_CELLS - 1, k)).toBe(0);
    }
  });
});
