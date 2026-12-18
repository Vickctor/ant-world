import {
  BONE_TABLE_BONES,
  BONE_TABLE_FPS,
  BONE_TABLE_FRAMES,
  TEXELS_PER_BONE,
} from '@view3d/crowd/antRig';
import { crowdClips } from '@view3d/crowd/crowdClips';
import { buildPlaceholderAnt } from '@view3d/crowd/placeholderAnt';
import { bakePlaceholderClips } from '@view3d/crowd/syntheticClips';
import { createBoneTableTexture } from '@view3d/gfx/BoneTableTexture';

/** The placeholder ant, its baked clips and their bone table. */
export function antAnimation() {
  const baked = bakePlaceholderClips();
  const table = createBoneTableTexture(
    baked.texels,
    BONE_TABLE_FRAMES,
    BONE_TABLE_BONES * TEXELS_PER_BONE,
  );
  const animation = {
    clips: crowdClips(baked.clips),
    strideMm: baked.strideLengthMm,
    fps: BONE_TABLE_FPS,
  };
  return { table, antMesh: buildPlaceholderAnt(), animation };
}
