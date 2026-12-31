import { AnimalRig } from '@view3d/animal/AnimalRig';
import type { AnimalShape } from '@view3d/animal/AnimalView';
import { HEDGEHOG_SHAPE } from '@view3d/animal/hedgehogShape';
import { LIZARD_SHAPE } from '@view3d/animal/lizardShape';
import { SQUIRREL_SHAPE } from '@view3d/animal/squirrelShape';
import { TOAD_SHAPE } from '@view3d/animal/toadShape';
import { BirdMesh } from '@view3d/bird/BirdMesh';
import { describe, expect, it } from 'vitest';

const SHAPES: readonly AnimalShape[] = [
  ...[TOAD_SHAPE, LIZARD_SHAPE, HEDGEHOG_SHAPE, SQUIRREL_SHAPE],
];

describe.each(SHAPES)('the $name as it is drawn (MV-05)', (shape) => {
  const mesh = new BirdMesh();
  shape.draw(mesh);
  const geometry = mesh.build();

  it('has parents before their children, each a bone of its own', () => {
    shape.bones.forEach(({ parent }, k) => {
      expect(parent).toBeLessThan(k);
    });
    expect(shape.bones[0]?.parent).toBe(-1);
  });

  it('has a whole skin, held by its bones, within the round it is drawn for', () => {
    const { position, normal, skinIndex, skinWeight } = geometry.attributes;
    if (!position || !normal || !skinIndex || !skinWeight) throw new Error('no skin');
    let [far, worst, last] = [0, 0, 0];
    for (let k = 0; k < position.count; k++) {
      far = Math.max(far, Math.hypot(position.getX(k), position.getY(k), position.getZ(k)));
      const long = Math.hypot(normal.getX(k), normal.getY(k), normal.getZ(k));
      const held = [0, 1, 2, 3].reduce((sum, n) => sum + skinWeight.getComponent(k, n), 0);
      worst = Math.max(worst, Math.abs(long - 1), Math.abs(held - 1));
      for (let n = 0; n < 4; n++) last = Math.max(last, skinIndex.getComponent(k, n));
    }
    expect(far).toBeLessThanOrEqual(shape.roundMm);
    expect(worst).toBeLessThan(0.02);
    expect(last).toBeLessThan(shape.bones.length);
  });

  it('stays cheap to draw', () => {
    expect((geometry.index?.count ?? geometry.attributes.position?.count ?? 0) / 3).toBeLessThan(
      40_000,
    );
  });
});

describe('AnimalRig (MV-05)', () => {
  it('turns a bone about its own joint, its children with it, and rests again', () => {
    const rig = new AnimalRig([
      { parent: -1, at: [0, 10, 0] },
      { parent: 0, at: [0, 10, 20] },
    ]);
    const child = () => {
      rig.object.updateMatrixWorld(true);
      const { elements } = rig.bone(1).matrixWorld;
      return [elements[12], elements[13], elements[14]].map((v) => Math.round(v ?? 0));
    };
    expect(child()).toEqual([0, 10, 20]);
    rig.turn(0, 0, Math.PI / 2);
    expect(child()).toEqual([20, 10, 0]);
    rig.rest();
    rig.shift(1, 0, 5, 0);
    expect(child()).toEqual([0, 15, 20]);
  });
});
