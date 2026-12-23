import type { BufferGeometry } from '../gfx/three';
import { addLoft, type Station } from '../shapes/loft';
import { type SurfaceLook, SurfaceMesh } from '../shapes/SurfaceMesh';

const LARVA: SurfaceLook = { color: [0.62, 0.5, 0.33], roughness: 0.3, soft: 0.9 };
const EGG: SurfaceLook = { color: [0.6, 0.53, 0.4], roughness: 0.18, soft: 1 };
const COCOON: SurfaceLook = { color: [0.46, 0.33, 0.19], roughness: 0.72, soft: 0.55 };
const LARVA_SEGMENTS = 12;

/** A grown larva: a legless, curved, ringed grub about 3 mm long, lying on its back. */
export function buildLarva(): BufferGeometry {
  const stations: Station[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = 0.16 + 0.42 * Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.9;
    stations.push({ z: 1.4 - 2.8 * t, y: 0.35 + 0.75 * (1 - t) ** 3, rx: r, ry: r * 0.92 });
  }
  const mesh = new SurfaceMesh();
  addLoft(mesh, stations, {
    rings: 60,
    sides: 20,
    round: [0.12, 0.16],
    relief: (u) => 1 - 0.07 * Math.abs(Math.cos(u * Math.PI * LARVA_SEGMENTS)) ** 6,
    look: () => LARVA,
  });
  return mesh.build();
}

function oval(length: number, radius: number, look: SurfaceLook): BufferGeometry {
  const mesh = new SurfaceMesh();
  const middle = { y: radius, rx: radius, ry: radius };
  addLoft(
    mesh,
    [
      { ...middle, z: length / 2 },
      { ...middle, z: 0 },
      { ...middle, z: -length / 2 },
    ],
    { rings: 14, sides: 12, round: [0.5, 0.5], look: () => look },
  );
  return mesh.build();
}

export function buildEgg(): BufferGeometry {
  return oval(0.62, 0.17, EGG);
}

/** A pupa in its silk cocoon. */
export function buildCocoon(): BufferGeometry {
  return oval(3.1, 0.66, COCOON);
}
