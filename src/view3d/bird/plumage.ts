import { hash2, smoothstep } from '../shapes/noise';

/** The robin's colours (Erithacus rubecula), linear. */
export type Colour = readonly [number, number, number];

export const PLUMAGE = {
  back: [0.15, 0.108, 0.054],
  crown: [0.13, 0.092, 0.045],
  breast: [0.66, 0.135, 0.018],
  rim: [0.27, 0.29, 0.31],
  flank: [0.5, 0.36, 0.2],
  belly: [0.74, 0.7, 0.62],
  flight: [0.075, 0.053, 0.032],
  fringe: [0.2, 0.14, 0.062],
  buff: [0.52, 0.34, 0.14],
  beak: [0.03, 0.022, 0.018],
  leg: [0.2, 0.1, 0.065],
  claw: [0.03, 0.022, 0.018],
  eye: [0.006, 0.004, 0.003],
  lid: [0.36, 0.2, 0.1],
} as const satisfies Record<string, Colour>;

export function mixed(a: Colour, b: Colour, share: number): Colour {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
}

export function shade([r, g, b]: Colour, by: number): Colour {
  return [r * by, g * by, b * by];
}

/**
 * The colour of the body and the head at `u` along the spine (0 the tail's root … 1 the
 * forehead), `up` 1 on the back … −1 under the belly: the orange face and breast with their grey
 * rim, the olive back, the pale belly.
 */
export function plumageAt(u: number, up: number): Colour {
  // The orange goes from the forehead round the eye and down over the breast.
  const face = smoothstep(0.86, 0.93, u);
  const edge = -0.02 + 0.5 * smoothstep(0.62, 0.84, u) + 0.75 * face;
  const below = smoothstep(edge + 0.06, edge - 0.06, up);
  const bib = below * smoothstep(0.35, 0.45, u);
  const rim =
    smoothstep(edge + 0.42, edge + 0.16, up) * smoothstep(0.46, 0.6, u) * (1 - face) * (1 - bib);
  const olive = mixed(PLUMAGE.back, PLUMAGE.crown, smoothstep(0.6, 0.8, u));
  const side = mixed(olive, PLUMAGE.flank, smoothstep(0.12, -0.2, up));
  const under = mixed(side, PLUMAGE.belly, smoothstep(-0.35, -0.75, up));
  return mixed(mixed(under, PLUMAGE.rim, 0.75 * rim), PLUMAGE.breast, bib);
}

/** Every feather a little lighter or darker than its neighbours. */
export function varied(colour: Colour, feather: number, by = 0.22): Colour {
  return shade(colour, 1 + by * (hash2(feather, 17, 91) - 0.5));
}
