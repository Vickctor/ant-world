import { TOAD_BALANCE } from '@content/balance/bigAnimals';
import { AnimalRig } from '@view3d/animal/AnimalRig';
import { HEDGEHOG_MOVES } from '@view3d/animal/hedgehogMoves';
import { LIZARD_MOVES } from '@view3d/animal/lizardMoves';
import type { RoamerPose, SitterPose } from '@view3d/animal/moves';
import { SQUIRREL_MOVES } from '@view3d/animal/squirrelMoves';
import { TOAD_MOVES } from '@view3d/animal/toadMoves';
import { TOAD_BONE } from '@view3d/animal/toadShape';
import { describe, expect, it } from 'vitest';

const sitting = (over: Partial<SitterPose> = {}): SitterPose => ({
  ...{ s: 1, strikeS: Number.POSITIVE_INFINITY, reachMm: 80, goneMm: 0, goes: false, slope: 0 },
  ...over,
});
const finite = (rig: AnimalRig, bones: number) => {
  rig.object.updateMatrixWorld(true);
  return Array.from({ length: bones }, (_, k) => rig.bone(k).matrixWorld.elements).every((m) =>
    m.every(Number.isFinite),
  );
};

describe.each([
  ['toad', TOAD_MOVES],
  ['lizard', LIZARD_MOVES],
] as const)('the moves of the %s (MV-05)', (_, moves) => {
  it('are whole at every moment of its sitting, its strike and its way', () => {
    const { shape, travel } = moves;
    const rig = new AnimalRig(shape.bones);
    for (let k = 0; k <= 60; k++) {
      moves.lay(rig, sitting({ s: k * 0.13, strikeS: k * 0.03, slope: 0.4 }));
      expect(finite(rig, shape.bones.length)).toBe(true);
      const goneMm = (travel.mm * k) / 60;
      moves.lay(rig, sitting({ s: k * 0.13, goneMm, goes: true }));
      expect(finite(rig, shape.bones.length)).toBe(true);
      expect(moves.liftAt(goneMm)).toBeGreaterThanOrEqual(0);
    }
  });

  it('go no further than the ant, and end where they began', () => {
    for (const s of [-1, 0, 0.05, 0.2, 0.6, 3, Number.POSITIVE_INFINITY]) {
      expect(moves.dartAt(s)).toBeGreaterThanOrEqual(0);
      expect(moves.dartAt(s)).toBeLessThanOrEqual(1);
    }
    expect([moves.dartAt(-1), moves.dartAt(Number.POSITIVE_INFINITY)]).toEqual([0, 0]);
  });
});

describe('the strikes (MV-05)', () => {
  it("shoots the toad's tongue out to the ant and back into its mouth", () => {
    const rig = new AnimalRig(TOAD_MOVES.shape.bones);
    const tipAt = (strikeS: number, reachMm: number) => {
      TOAD_MOVES.lay(rig, sitting({ strikeS, reachMm }));
      rig.object.updateMatrixWorld(true);
      return rig.bone(TOAD_BONE.tip).matrixWorld.elements[14] ?? 0;
    };
    const home = tipAt(Number.POSITIVE_INFINITY, 80);
    const out = Math.max(...Array.from({ length: 40 }, (_, k) => tipAt(k * 0.01, 80)));
    expect(out).toBeGreaterThan(home + 20);
    expect(Math.abs(out - 80)).toBeLessThan(16);
    expect(tipAt(2, 80)).toBeCloseTo(home, 0);
    expect(TOAD_BALANCE.strike.reachMm).toBeLessThanOrEqual(90);
  });

  it('throws the whole lizard at the ant within a moment', () => {
    const most = Math.max(...Array.from({ length: 60 }, (_, k) => LIZARD_MOVES.dartAt(k * 0.02)));
    expect(most).toBeGreaterThan(0.95);
  });
});

describe.each([
  ['hedgehog', HEDGEHOG_MOVES],
  ['squirrel', SQUIRREL_MOVES],
] as const)('the moves of the %s (MV-05)', (_, moves) => {
  it('are whole as it goes, searches and sits, with its feet never in the ground', () => {
    const rig = new AnimalRig(moves.shape.bones);
    for (let k = 0; k <= 60; k++) {
      const share = k / 60;
      const poses: RoamerPose[] = [
        { s: k * 0.1, deed: { search: 0, sit: 0 }, pace: share, goneMm: k * 7 },
        { s: k * 0.1, deed: { search: share, sit: 0 }, pace: 0, goneMm: 0 },
        { s: k * 0.1, deed: { search: 0, sit: share }, pace: 0, goneMm: 0 },
      ];
      for (const pose of poses) {
        moves.lay(rig, pose);
        expect(finite(rig, moves.shape.bones.length)).toBe(true);
        expect(moves.liftAt(pose)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
