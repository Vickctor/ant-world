import {
  ANT_CLIP_BITE,
  ANT_CLIP_IDLE,
  ANT_CLIP_STRUGGLE,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@application/SnapshotBuffer';
import { createRenderSnapshot, type RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import { FoodStir, MAX_STIRRED, type StirrablePiece } from '@view3d/garden/FoodStir';
import { describe, expect, it } from 'vitest';

/** The life in the food the ants work at (M8-26). */
const EYE = { x: 0, y: 40, z: 0 };
const FRAME = 1 / 60;
const NOBODY = snapshot([]);

function snapshot(at: readonly (readonly [x: number, z: number, clip: number])[]): RenderSnapshot {
  const shot = createRenderSnapshot(Math.max(1, at.length));
  shot.antCount = at.length;
  at.forEach(([x, z, clip], i) => {
    shot.antPose.set([x, 0, z], i * SNAPSHOT_POSE_FLOATS);
    shot.antVisual.set([REGION_SURFACE, 0, clip], i * SNAPSHOT_VISUAL_BYTES);
  });
  return shot;
}

const piece = (id: number, x = 0, reachMm = 2): StirrablePiece => ({ id, x, z: 0, reachMm });

/** Plays `seconds`; the farthest the first moving piece went each way, and its greatest tip. */
function play(stir: FoodStir, seconds: number, ants: RenderSnapshot, prey = NOBODY) {
  const far = { east: 0, west: 0, tip: 0, hop: 0 };
  for (let k = 0; k < seconds / FRAME; k++) {
    stir.update(FRAME, ants, prey, EYE);
    const one = stir.stirred[0];
    far.east = Math.max(far.east, one?.dx ?? 0);
    far.west = Math.max(far.west, -(one?.dx ?? 0));
    far.tip = Math.max(far.tip, Math.hypot(one?.tipX ?? 0, one?.tipZ ?? 0));
    far.hop = Math.max(far.hop, one?.dy ?? 0);
  }
  return far;
}

describe('FoodStir (M8-26)', () => {
  it('moves a piece towards the ants tearing at it in turn, and lets it settle after them', () => {
    const stir = new FoodStir();
    stir.setPieces([piece(1)]);
    const ants = snapshot([
      [3, 0, ANT_CLIP_BITE],
      [-3, 0, ANT_CLIP_BITE],
    ]);
    const far = play(stir, 3, ants);
    expect(far.east).toBeGreaterThan(0.2);
    expect(far.west).toBeGreaterThan(0.2);
    expect(Math.max(far.east, far.west)).toBeLessThan(0.5);
    expect(stir.has(1)).toBe(true);
    play(stir, 1.5, NOBODY);
    expect(stir.stirred).toHaveLength(0);
  });

  it('leaves alone what nobody tears at, what is heavy, and what is far from the camera', () => {
    const stir = new FoodStir();
    stir.setPieces([piece(1), piece(2, 50, 14), piece(3, 900)]);
    play(
      stir,
      1,
      snapshot([
        [3, 0, ANT_CLIP_IDLE],
        [65, 0, ANT_CLIP_BITE],
        [903, 0, ANT_CLIP_BITE],
      ]),
    );
    expect(stir.stirred).toHaveLength(0);
  });

  it('never moves more than a few pieces at once', () => {
    const stir = new FoodStir();
    const all = Array.from({ length: 10 }, (_, k) => piece(k, k * 20));
    stir.setPieces(all);
    play(stir, 1, snapshot(all.map(({ x }) => [x + 3, 0, ANT_CLIP_BITE])));
    expect(stir.stirred).toHaveLength(MAX_STIRRED);
  });

  it('makes an insect jerk for a few seconds where it was killed, ever weaker', () => {
    const stir = new FoodStir();
    stir.setPieces([piece(1, 60)]);
    play(stir, 1, NOBODY, snapshot([[0, 0, ANT_CLIP_STRUGGLE]]));
    stir.setPieces([piece(1, 60), piece(2)]);
    expect(stir.stirred.map(({ id }) => id)).toEqual([2]);
    const first = play(stir, 1.5, NOBODY);
    expect(first.tip).toBeGreaterThan(0.1);
    expect(first.hop).toBeGreaterThan(0.1);
    const later = play(stir, 1.5, NOBODY);
    expect(later.tip).toBeLessThan(first.tip / 2);
    play(stir, 3, NOBODY);
    expect(stir.stirred).toHaveLength(0);
  });

  it('does not stir food that was lying there, or that turned up away from any fight', () => {
    const stir = new FoodStir();
    stir.setPieces([piece(1)]);
    play(stir, 1, NOBODY, snapshot([[0, 0, ANT_CLIP_STRUGGLE]]));
    stir.setPieces([piece(1), piece(2, 30)]);
    expect(stir.stirred).toHaveLength(0);
  });

  it('lies still at once when the player asks for calm', () => {
    const stir = new FoodStir();
    stir.setPieces([piece(1)]);
    play(stir, 1, snapshot([[3, 0, ANT_CLIP_BITE]]));
    expect(stir.still()).toBe(true);
    expect(stir.stirred).toHaveLength(0);
    expect(stir.still()).toBe(false);
  });
});
