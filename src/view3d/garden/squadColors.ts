import { Color } from '../gfx/three';

/**
 * The squads' colours by slot − 1 (MS-05b, ADR-0064), the same as on their cards
 * (`actions/EventStrip.module.css`): apart from the marks' green and red and the picked ant's gold.
 */
export const SQUAD_COLORS: readonly Color[] = [
  new Color(0x3f8cf2),
  new Color(0xd957d9),
  new Color(0xfa8c1f),
];

/** The guard posts' colour, apart from the squads' and the trails', one for each post there can be (MS-10, ADR-0071). */
export const POST_COLOR = new Color(0xf2e04a);
export const POST_COLORS: readonly Color[] = [POST_COLOR, POST_COLOR, POST_COLOR];

export const squadColor = (slot: number): Color =>
  SQUAD_COLORS[(slot - 1) % SQUAD_COLORS.length] ?? new Color(1, 1, 1);
