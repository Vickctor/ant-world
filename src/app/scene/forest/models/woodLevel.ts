import { FOREST_DETAIL } from '@content/forestDetail';

/** The plainest level of detail of the forest's models. */
export const FAR_LEVEL = 2;

/**
 * The level a chunk's wood is drawn at, `farMm` from the camera: 0 near, 1 further, 2 beyond.
 * The one `shown` is kept a little past its distance, so a chunk at the edge does not flicker.
 */
export function woodLevel(farMm: number, shown: number): number {
  const { nearMm, midMm, keep } = FOREST_DETAIL.wood;
  const reach = (level: number, mm: number) => (shown <= level ? mm * keep : mm);
  if (farMm < reach(0, nearMm)) return 0;
  return farMm < reach(1, midMm) ? 1 : FAR_LEVEL;
}
