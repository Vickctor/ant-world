import { endFade, lengthOf, pointAt, type Ribbon, type Span } from './trailRibbon';

/** One step forward and how far a step lies to the side of the line (mm). */
const STRIDE_MM = 3.2;
const SIDE_MM = 1.4;
/** The radius of one print (mm) and the points around it. */
const PRINT_MM = 0.75;
const RIM = 6;
/** How much the faintest print shows of the clearest one. */
const WORN = 0.45;

/**
 * Small soft footprints along the line through `points` (x, z, x, z …), over `spans` of it,
 * stepping left and right in turn: the trail is seen by its tracks, not as a band. Each print is
 * a little worn, and they melt into the ground at the ends of each span.
 */
export function footprints(
  points: readonly number[],
  spans: readonly Span[],
  heightAt: (x: number, z: number) => number,
): Ribbon {
  const length = lengthOf(points);
  const half = STRIDE_MM / 2;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (const [from, to] of spans) {
    const [fromMm, toMm] = [from * length, to * length];
    for (let n = Math.ceil(fromMm / half); n * half < toMm; n++) {
      const at = n * half;
      const { x, z, ux, uz } = pointAt(points, at);
      const side = n % 2 === 0 ? -SIDE_MM : SIDE_MM;
      const shown = endFade(at - fromMm, toMm - fromMm) * wear(n);
      print(x - uz * side, z + ux * side, shown, heightAt, { positions, colors, index });
    }
  }
  return {
    positions: Float32Array.from(positions),
    colors: Float32Array.from(colors),
    index: Uint32Array.from(index),
  };
}

interface Lists {
  readonly positions: number[];
  readonly colors: number[];
  readonly index: number[];
}

/** One soft print at (x, z): all there in its middle, clear at its rim. */
function print(
  x: number,
  z: number,
  shown: number,
  heightAt: (x: number, z: number) => number,
  { positions, colors, index }: Lists,
): void {
  const middle = positions.length / 3;
  positions.push(x, heightAt(x, z), z);
  colors.push(1, 1, 1, shown);
  for (let k = 0; k < RIM; k++) {
    const angle = (k / RIM) * Math.PI * 2;
    const px = x + Math.cos(angle) * PRINT_MM;
    const pz = z + Math.sin(angle) * PRINT_MM;
    positions.push(px, heightAt(px, pz), pz);
    colors.push(1, 1, 1, 0);
    index.push(middle, middle + 1 + k, middle + 1 + ((k + 1) % RIM));
  }
}

/** How clear the `n`th print is: the same every time it is drawn, between WORN and 1. */
function wear(n: number): number {
  const noise = Math.sin(n * 12.9898) * 43758.5453;
  return WORN + (1 - WORN) * (noise - Math.floor(noise));
}
