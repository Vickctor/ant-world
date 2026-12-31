import { FILM } from '../gfx/filmLook';
import type { SurfaceLook } from '../shapes/SurfaceMesh';
import { ANT_PARTS } from './antColors';

/** How the surfaces of the realistic ant look (MR-03): linear colours, gloss and thinness. */
const PART = {
  body: ANT_PARTS.indexOf('body'),
  bodyLight: ANT_PARTS.indexOf('bodyLight'),
  limb: ANT_PARTS.indexOf('limb'),
  eye: ANT_PARTS.indexOf('eye'),
  mandible: ANT_PARTS.indexOf('mandible'),
} as const;

export const SHELL: SurfaceLook = {
  color: [0.02, 0.0125, 0.009],
  roughness: 0.36,
  soft: 0.05,
  part: PART.body,
};
export const LIMB: SurfaceLook = {
  // The film's sun is stronger: legs that let it through take on the soil's own brown.
  color: FILM ? [0.022, 0.012, 0.008] : [0.05, 0.024, 0.012],
  roughness: 0.38,
  soft: FILM ? 0.12 : 0.35,
  part: PART.limb,
};
export const FOOT: SurfaceLook = {
  color: FILM ? [0.052, 0.027, 0.015] : [0.12, 0.058, 0.026],
  roughness: 0.45,
  soft: FILM ? 0.22 : 0.5,
  part: PART.limb,
};
export const JAW: SurfaceLook = {
  color: [0.085, 0.033, 0.014],
  roughness: 0.3,
  soft: 0.3,
  part: PART.mandible,
};
export const EYE: SurfaceLook = {
  color: [0.006, 0.006, 0.007],
  roughness: 0.16,
  soft: 0,
  part: PART.eye,
};
export const HAIR: SurfaceLook = {
  color: [0.27, 0.2, 0.12],
  roughness: 0.5,
  soft: 0.8,
  part: PART.bodyLight,
};

/** A look `t` of the way from `a` to `b`. */
export function blend(a: SurfaceLook, b: SurfaceLook, t: number): SurfaceLook {
  const mix = (x: number, y: number): number => x + (y - x) * t;
  return {
    color: [mix(a.color[0], b.color[0]), mix(a.color[1], b.color[1]), mix(a.color[2], b.color[2])],
    roughness: mix(a.roughness, b.roughness),
    soft: mix(a.soft, b.soft),
    // A surface is one part throughout, the first look's.
    part: a.part ?? 0,
  };
}
