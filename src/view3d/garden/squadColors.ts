import { Color } from '../gfx/three';

/**
 * The squads' colours by slot − 1 (MS-05b, ADR-0064), the same as on their cards
 * (`SquadPanel.module.css`): apart from the marks' green and red and the picked ant's gold.
 */
export const SQUAD_COLORS: readonly Color[] = [
  new Color(0x3f8cf2),
  new Color(0xd957d9),
  new Color(0xfa8c1f),
];

export const squadColor = (slot: number): Color =>
  SQUAD_COLORS[(slot - 1) % SQUAD_COLORS.length] ?? new Color(1, 1, 1);
