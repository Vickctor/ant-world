import {
  dot,
  fract,
  normalWorld,
  positionWorld,
  screenCoordinate,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';
import type { SeasonLook } from '../SeasonLook';

const ROUGHNESS = 0.9;
/** Between these heights (mm) a big trunk fades out: its crown is far above the picture. */
const FADE_FROM_MM = 1_050;
const FADE_TO_MM = 1_700;

/**
 * The forest's wood and litter (M7-03a, ADR-0108): the shared palette in the season's greens,
 * frost and snow, under the veil where no ant is. A trunk thins out dot by dot towards its top,
 * so from high above no cut stem shows.
 */
export function createForestMaterial(
  palette: Texture,
  look: SeasonLook,
  veil: GroundVeil | null,
): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: ROUGHNESS, metalness: 0 });
  const base = texture(palette, uv()).rgb;
  const seen = look.cover(look.plants(base), normalWorld.y.clamp(0, 1));
  material.colorNode = veil ? veil.over(seen, positionWorld.x, positionWorld.z) : seen;
  const gone = smoothstep(FADE_FROM_MM, FADE_TO_MM, positionWorld.y);
  // Interleaved gradient noise: an even pattern of dots over the screen.
  const dots = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  material.opacityNode = step(gone, dots.mul(0.998).add(0.001));
  material.alphaTest = 0.5;
  material.name = 'forest';
  return material;
}
