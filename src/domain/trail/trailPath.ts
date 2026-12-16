/** How a drawn line becomes a trail's (content/balance/directives.ts). */
export interface TrailShape {
  /** The points of a trail lie this far apart (mm). */
  readonly spacingMm: number;
  /** The shortest and the longest trail (mm). */
  readonly lengthMm: readonly [number, number];
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/**
 * The trail a line drawn through `drawn` (x, z, x, z …) makes: from the entrance, points
 * `spacingMm` apart along it, its very end too, and no longer than the longest. Null when it is
 * shorter than the shortest.
 */
export function trailPath(
  entrance: Spot,
  drawn: readonly number[],
  { spacingMm, lengthMm: [shortest, longest] }: TrailShape,
): number[] | null {
  const pen: Pen = { x: entrance.x, z: entrance.z, length: 0, since: 0 };
  const path = [entrance.x, entrance.z];
  for (let k = 0; k + 1 < drawn.length && pen.length < longest; k += 2) {
    drawTo(pen, drawn[k] ?? 0, drawn[k + 1] ?? 0, { path, spacingMm, longest });
  }
  if (pen.length < shortest) return null;
  if (pen.since > 0) path.push(pen.x, pen.z);
  return path;
}

interface Pen {
  x: number;
  z: number;
  /** How long the line is, and how far behind the pen its last point lies (mm). */
  length: number;
  since: number;
}

/** Draws straight on to (x, z), or till the line is `longest`, leaving a point every spacing. */
function drawTo(
  pen: Pen,
  x: number,
  z: number,
  line: { readonly path: number[]; readonly spacingMm: number; readonly longest: number },
): void {
  const { path, spacingMm, longest } = line;
  let left = Math.hypot(x - pen.x, z - pen.z);
  if (!(left > 0)) return;
  const ux = (x - pen.x) / left;
  const uz = (z - pen.z) / left;
  while (left > 0 && pen.length < longest) {
    const go = Math.min(left, spacingMm - pen.since, longest - pen.length);
    pen.x += ux * go;
    pen.z += uz * go;
    left = go < left ? left - go : 0;
    pen.length += go;
    pen.since += go;
    if (pen.since < spacingMm) continue;
    path.push(pen.x, pen.z);
    pen.since = 0;
  }
}
