/** What the player's ant can feel with her antennae and bite (M9-08). */
export const TOUCH_KINDS = [
  ...(['soil', 'stone', 'wood', 'moss', 'leaf', 'stem', 'water'] as const),
  // The loose ones, which she picks up.
  ...(['pebble', 'crumb', 'chip', 'husk', 'petal', 'flake', 'drop'] as const),
  ...(['springtail', 'woodlouse', 'mite', 'ladybird', 'snail', 'butterfly'] as const),
  ...(['bumblebee', 'bee', 'earthworm', 'millipede', 'bushCricket'] as const),
  'nestmate',
] as const;
export type TouchKind = (typeof TOUCH_KINDS)[number];

/** What she did to it. */
export type TouchDeed = 'felt' | 'bitten' | 'dropped';

export interface AntTouched {
  readonly kind: TouchKind;
  readonly deed: TouchDeed;
}
