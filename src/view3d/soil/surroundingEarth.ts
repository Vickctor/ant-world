import { BufferAttribute, BufferGeometry } from '../gfx/three';

/** The soil's material id at (x, y) mm of the slice's front. */
export type SoilAt = (x: number, y: number) => number;

/** How far the earth goes on past the slice (mm). */
const REACH_MM = 460;
/** Its faces: the layers' borders need them low, not narrow (mm). */
const CELL_MM = { wide: 16, high: 4 } as const;
/** It laps over the slice's rim, whose normals bend round its corner and would show as a line. */
const RIM_MM = 2.4;
const OVER_MM = 0.05;
/** The layers wave from this far on past the slice (mm). */
const WAVES_FROM_MM = 40;

/**
 * The cut earth round the slice: a flat frame on its left, right and below it. The slice's layers
 * go on in it, waving a little, and the farther, the darker (its occlusion).
 */
export function surroundingEarth(
  width: number,
  height: number,
  z: number,
  materialAt: SoilAt,
): BufferGeometry {
  const positions: number[] = [];
  const soil: number[] = [];
  const index: number[] = [];

  const vertex = (x: number, y: number) => {
    const inX = Math.min(width - 1, Math.max(1, x));
    const out = Math.hypot(x - inX, Math.min(0, y));
    const wave = 5 * Math.sin(x * 0.021) + 3 * Math.sin(x * 0.057 + 1);
    const inY = Math.min(height - 1, Math.max(1, y + Math.min(1, out / WAVES_FROM_MM) * wave));
    positions.push(x, y, z + OVER_MM);
    soil.push(materialAt(inX, inY), 0, 255 * (1 - Math.min(1, out / REACH_MM)), 0);
  };
  const sheet = (x0: number, x1: number, y0: number, y1: number) => {
    const nx = Math.ceil((x1 - x0) / CELL_MM.wide);
    const ny = Math.ceil((y1 - y0) / CELL_MM.high);
    const first = positions.length / 3;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) vertex(x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = first + j * (nx + 1) + i;
        index.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
      }
  };
  sheet(-REACH_MM, RIM_MM, -REACH_MM, height);
  sheet(width - RIM_MM, width + REACH_MM, -REACH_MM, height);
  sheet(RIM_MM, width - RIM_MM, -REACH_MM, RIM_MM);

  const made = new BufferGeometry();
  const normals = positions.map((_, k) => (k % 3 === 2 ? 1 : 0));
  made.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  made.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  made.setAttribute('soil', new BufferAttribute(new Uint8Array(soil), 4, true));
  made.setIndex(index);
  return made;
}
