import type { Rng } from '@domain/core/Rng';
import type { SoilChunkMesh } from '@view3d/soil/SoilView';

/** The soil face seen through the glass, split into a grid of chunks (mm). */
export interface SoilLayout {
  readonly widthMm: number;
  readonly heightMm: number;
  /** z of the soil face where nothing is dug (just behind the glass). */
  readonly faceZ: number;
  readonly columns: number;
  readonly rows: number;
}

interface Tunnel {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly radius: number;
}

const SAND: readonly [number, number, number] = [0.5, 0.38, 0.26];
const TUNNEL_WALL: readonly [number, number, number] = [0.68, 0.55, 0.4];
const TUNNEL_DEPTH_MM = 7;

/**
 * Stand-in soil for the render measurement until the voxel mesher exists (M0-06): a relief
 * field with dug galleries, shafts and chambers, meshed as a regular grid per chunk.
 * Chunks share the field, so their seams match.
 */
export function buildSyntheticSoil(
  layout: SoilLayout,
  trianglesPerChunk: number,
  rng: Rng,
): SoilChunkMesh[] {
  const tunnels = generateTunnels(layout, rng);
  const cells = Math.max(2, Math.round(Math.sqrt(trianglesPerChunk / 2)));
  const chunkWidth = layout.widthMm / layout.columns;
  const chunkHeight = layout.heightMm / layout.rows;
  const chunks: SoilChunkMesh[] = [];
  for (let row = 0; row < layout.rows; row++) {
    for (let column = 0; column < layout.columns; column++) {
      const x0 = -layout.widthMm / 2 + column * chunkWidth;
      const y0 = row * chunkHeight;
      chunks.push(meshChunk(layout, tunnels, x0, y0, chunkWidth, chunkHeight, cells));
    }
  }
  return chunks;
}

function generateTunnels(layout: SoilLayout, rng: Rng): Tunnel[] {
  const { widthMm: w, heightMm: h } = layout;
  const tunnels: Tunnel[] = [];
  let x = (rng.float() - 0.5) * w * 0.3;
  let y = h;
  // A winding main shaft from the surface, with galleries branching sideways.
  for (let level = 0; level < 6; level++) {
    const nx = Math.max(-w * 0.45, Math.min(w * 0.45, x + (rng.float() - 0.5) * w * 0.35));
    const ny = y - h * (0.12 + rng.float() * 0.06);
    tunnels.push({ ax: x, ay: y, bx: nx, by: ny, radius: 2.2 });
    const gallery = (rng.float() < 0.5 ? -1 : 1) * w * (0.15 + rng.float() * 0.25);
    const gy = ny + (rng.float() - 0.5) * 6;
    tunnels.push({ ax: nx, ay: ny, bx: nx + gallery, by: gy, radius: 2 });
    tunnels.push({
      ax: nx + gallery,
      ay: gy,
      bx: nx + gallery * 1.05,
      by: gy,
      radius: 6 + rng.float() * 3,
    });
    x = nx;
    y = ny;
  }
  return tunnels;
}

/** 1 inside a tunnel, falling to 0 over 1.5 mm outside it. */
function dug(tunnels: readonly Tunnel[], px: number, py: number): number {
  let best = 0;
  for (const t of tunnels) {
    const dx = t.bx - t.ax;
    const dy = t.by - t.ay;
    const lengthSq = dx * dx + dy * dy || 1;
    const s = Math.max(0, Math.min(1, ((px - t.ax) * dx + (py - t.ay) * dy) / lengthSq));
    const distance = Math.hypot(px - (t.ax + s * dx), py - (t.ay + s * dy)) - t.radius;
    const value = 1 - Math.max(0, Math.min(1, distance / 1.5));
    best = Math.max(best, value * value * (3 - 2 * value));
  }
  return best;
}

function depthAt(layout: SoilLayout, tunnels: readonly Tunnel[], px: number, py: number): number {
  // Gentle, irregular undulation; fine detail comes from the grain texture, not the mesh.
  const relief =
    0.5 * Math.sin(px * 0.071 + 1.3) * Math.sin(py * 0.093 + 0.4) +
    0.18 * Math.sin(px * 0.31 + py * 0.17) * Math.sin(py * 0.27 - px * 0.11);
  return layout.faceZ + relief - TUNNEL_DEPTH_MM * dug(tunnels, px, py);
}

function meshChunk(
  layout: SoilLayout,
  tunnels: readonly Tunnel[],
  x0: number,
  y0: number,
  width: number,
  height: number,
  cells: number,
): SoilChunkMesh {
  const side = cells + 1;
  const positions = new Float32Array(side * side * 3);
  const normals = new Float32Array(side * side * 3);
  const colors = new Uint8Array(side * side * 4);
  const indices = new Uint32Array(cells * cells * 6);
  const e = 0.25;

  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const v = j * side + i;
      const px = x0 + (width * i) / cells;
      const py = y0 + (height * j) / cells;
      const pz = depthAt(layout, tunnels, px, py);
      positions.set([px, py, pz], v * 3);

      const dzdx =
        (depthAt(layout, tunnels, px + e, py) - depthAt(layout, tunnels, px - e, py)) / (2 * e);
      const dzdy =
        (depthAt(layout, tunnels, px, py + e) - depthAt(layout, tunnels, px, py - e)) / (2 * e);
      const length = Math.hypot(dzdx, dzdy, 1);
      normals.set([-dzdx / length, -dzdy / length, 1 / length], v * 3);

      const inside = dug(tunnels, px, py);
      colors.set(
        [
          Math.round((SAND[0] + (TUNNEL_WALL[0] - SAND[0]) * inside) * 255),
          Math.round((SAND[1] + (TUNNEL_WALL[1] - SAND[1]) * inside) * 255),
          Math.round((SAND[2] + (TUNNEL_WALL[2] - SAND[2]) * inside) * 255),
          Math.round((1 - 0.6 * inside * (1 - inside) * 4 * 0.5) * 255),
        ],
        v * 4,
      );
    }
  }
  let k = 0;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * side + i;
      const b = a + 1;
      const c = a + side;
      const d = c + 1;
      indices.set([a, b, d, a, d, c], k);
      k += 6;
    }
  }
  return { positions, normals, colors, indices };
}
