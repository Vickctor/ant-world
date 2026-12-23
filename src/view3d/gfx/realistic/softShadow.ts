import { add, Fn, float, reference, texture, vec2 } from 'three/tsl';
import type { DepthTexture, LightShadow, Node } from 'three/webgpu';

interface ShadowSample {
  readonly depthTexture: DepthTexture;
  readonly shadowCoord: Node<'vec3'>;
  readonly shadow: LightShadow;
}

/** Texels between the taps. */
const STEP = 1.2;

/**
 * A soft shadow edge from nine smoothed taps in a fixed square (M9-01b). Three's own filter
 * turns its taps by a noise, which close up, at an ant's eye, shows as grain on every leaf.
 */
export const softShadow = Fn((sample) => {
  const { depthTexture, shadowCoord, shadow } = sample as unknown as ShadowSample;
  const size = reference('mapSize', 'vec2', shadow) as unknown as Node<'vec2'>;
  const texel = vec2(STEP).div(size);
  const taps: Node<'float'>[] = [];
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      const at = shadowCoord.xy.add(texel.mul(vec2(i, j)));
      const lit = texture(depthTexture, at).compare(shadowCoord.z) as unknown as Node<'float'>;
      // The middle counts four times, the sides twice, the corners once.
      taps.push(lit.mul(float((2 - Math.abs(i)) * (2 - Math.abs(j)))) as Node<'float'>);
    }
  }
  const [first, second, ...rest] = taps as [Node<'float'>, Node<'float'>, ...Node<'float'>[]];
  return add(first, second, ...rest).mul(1 / 16);
});
