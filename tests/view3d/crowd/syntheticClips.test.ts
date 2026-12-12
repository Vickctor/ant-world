import {
  ANT_BONES,
  BONE_TABLE_BONES,
  BONE_TABLE_FRAMES,
  boneIndex,
  type ClipRange,
  TEXELS_PER_BONE,
} from '@view3d/crowd/antRig';
import { PLACEHOLDER_JOINTS } from '@view3d/crowd/placeholderAnt';
import { bakePlaceholderClips, rotate } from '@view3d/crowd/syntheticClips';
import { describe, expect, it } from 'vitest';

const table = bakePlaceholderClips();

function texel(bone: number, frame: number, translation: boolean): number[] {
  const row = bone * TEXELS_PER_BONE + (translation ? 1 : 0);
  const at = (row * BONE_TABLE_FRAMES + frame) * 4;
  return Array.from(table.texels.subarray(at, at + 4));
}

/** Where a bind-pose point of `bone` ends up in `frame`. */
function skin(bone: number, frame: number, point: readonly number[]): number[] {
  const moved = rotate(texel(bone, frame, false), point);
  const t = texel(bone, frame, true);
  return [moved[0] + (t[0] ?? 0), moved[1] + (t[1] ?? 0), moved[2] + (t[2] ?? 0)];
}

const FEET = (['front', 'mid', 'hind'] as const).flatMap((pair) =>
  (['L', 'R'] as const).map((side) => {
    const tibia = boneIndex(`leg_${pair}_tibia.${side}`);
    const coxa = PLACEHOLDER_JOINTS[`leg_${pair}_coxa.${side}`];
    const knee = PLACEHOLDER_JOINTS[`leg_${pair}_tibia.${side}`];
    const foot = [Math.sign(knee[0]) * 1.45, 0, coxa[2] + (knee[2] - coxa[2]) * 1.6];
    return { tibia, foot };
  }),
);

/** A foot counts as grounded this close to the floor: the thorax roll lifts stance feet ~0.06 mm. */
const GROUND_MM = 0.08;

function frames(clip: ClipRange): number[] {
  return Array.from({ length: clip.frames }, (_, i) => clip.start + i);
}

describe('bakePlaceholderClips', () => {
  it('fills a 512 × 64 RGBA table with unit rotations everywhere', () => {
    expect(table.texels.length).toBe(BONE_TABLE_FRAMES * BONE_TABLE_BONES * TEXELS_PER_BONE * 4);
    for (let bone = 0; bone < BONE_TABLE_BONES; bone++) {
      for (const frame of [0, 47, 48, 200, 511]) {
        const [x = 0, y = 0, z = 0, w = 0] = texel(bone, frame, false);
        expect(Math.hypot(x, y, z, w)).toBeCloseTo(1, 5);
      }
    }
  });

  it('places the clips side by side inside the table', () => {
    const { walk, idle } = table.clips;
    expect(walk.start + walk.frames).toBeLessThanOrEqual(idle.start);
    expect(idle.start + idle.frames).toBeLessThanOrEqual(BONE_TABLE_FRAMES);
    expect(table.strideLengthMm).toBeGreaterThan(0);
  });

  it('keeps the body in place (the root does not move)', () => {
    for (const frame of frames(table.clips.walk)) {
      expect(texel(boneIndex('root'), frame, true)).toEqual([0, 0, 0, 0]);
    }
  });

  it('walks with at least three feet on the ground in every frame', () => {
    for (const frame of frames(table.clips.walk)) {
      const grounded = FEET.filter(
        ({ tibia, foot }) => Math.abs(skin(tibia, frame, foot)[1] ?? 1) < GROUND_MM,
      );
      expect(grounded.length, `frame ${frame}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('pushes the front-left foot backwards through its stance, then swings it forward', () => {
    // Front-left starts the cycle in stance, which lasts 55% of the clip.
    const { tibia, foot } = FEET[0] as (typeof FEET)[number];
    const walk = table.clips.walk;
    const stanceFrames = Math.floor(walk.frames * 0.55);
    const path = frames(walk).map((frame) => skin(tibia, frame, foot));
    for (let i = 1; i < stanceFrames; i++) {
      expect(path[i]?.[2] ?? 0, `frame ${i}`).toBeLessThan(path[i - 1]?.[2] ?? 0);
      expect(Math.abs(path[i]?.[1] ?? 1)).toBeLessThan(GROUND_MM);
    }
    const highest = Math.max(...path.map((p) => p[1] ?? 0));
    expect(highest, 'the swing lifts the foot clear of the ground').toBeGreaterThan(0.2);
  });

  it('loops: the last frame leads smoothly into the first', () => {
    for (const clip of [table.clips.walk, table.clips.idle]) {
      for (let bone = 0; bone < ANT_BONES.length; bone++) {
        const first = texel(bone, clip.start, false);
        const last = texel(bone, clip.start + clip.frames - 1, false);
        const second = texel(bone, clip.start + 1, false);
        const step = Math.hypot(...first.map((v, i) => v - (second[i] ?? 0)));
        const wrap = Math.hypot(...first.map((v, i) => v - (last[i] ?? 0)));
        expect(wrap, `${ANT_BONES[bone]} in clip at ${clip.start}`).toBeLessThanOrEqual(
          step * 3 + 0.02,
        );
      }
    }
  });
});
