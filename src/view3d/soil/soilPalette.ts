import { FILM } from '../gfx/filmLook';

/** How one soil of the nest looks (MR-02). */
export interface SoilLook {
  /** Its mean colour, linear RGB; the scanned earth adds the detail. */
  readonly color: readonly [number, number, number];
  /** How much of the scan's crumbs and of its finer grit shows, 0 … 1. */
  readonly crumbs: number;
  readonly grit: number;
  /** How far the scan's bumps bend the surface, 0 … 1. */
  readonly bumps: number;
}

/**
 * The soil materials, by material id (content/soil/soilMaterials.ts keeps the same order): air
 * (unused), humus (dark and crumbly), loam, sand (fine grit, no lumps), clay (smooth), stone.
 */
export const SOIL_LOOKS: readonly SoilLook[] = FILM
  ? [
      { color: [0, 0, 0], crumbs: 0, grit: 0, bumps: 0 },
      { color: [0.075, 0.05, 0.032], crumbs: 1, grit: 0.9, bumps: 1 },
      { color: [0.15, 0.1, 0.06], crumbs: 1, grit: 0.9, bumps: 1 },
      { color: [0.225, 0.158, 0.096], crumbs: 0.85, grit: 1, bumps: 0.9 },
      { color: [0.17, 0.092, 0.054], crumbs: 0.85, grit: 0.7, bumps: 0.8 },
      { color: [0.25, 0.24, 0.225], crumbs: 0.5, grit: 0.6, bumps: 0.4 },
    ]
  : [
      { color: [0, 0, 0], crumbs: 0, grit: 0, bumps: 0 },
      { color: [0.26, 0.18, 0.11], crumbs: 1, grit: 0.7, bumps: 1 },
      { color: [0.44, 0.32, 0.2], crumbs: 0.8, grit: 0.7, bumps: 0.8 },
      { color: [0.57, 0.45, 0.305], crumbs: 0.35, grit: 1, bumps: 0.45 },
      { color: [0.48, 0.31, 0.205], crumbs: 0.45, grit: 0.25, bumps: 0.35 },
      { color: [0.4, 0.385, 0.355], crumbs: 0.25, grit: 0.4, bumps: 0.2 },
    ];
