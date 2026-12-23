import { BufferAttribute, type BufferGeometry } from '../gfx/three';
import { buildGrain } from '../shapes/grain';
import { addLoft, type Station } from '../shapes/loft';
import { type SurfaceLook, SurfaceMesh } from '../shapes/SurfaceMesh';

const LARVA: SurfaceLook = { color: [0.62, 0.5, 0.33], roughness: 0.3, soft: 0.9 };
const EGG: SurfaceLook = { color: [0.6, 0.53, 0.4], roughness: 0.18, soft: 1 };
const COCOON: SurfaceLook = { color: [0.46, 0.33, 0.19], roughness: 0.72, soft: 0.55 };
const HONEYDEW: SurfaceLook = { color: [0.42, 0.17, 0.03], roughness: 0.06, soft: 0.8 };
/** White: the instance's colour goes over it. */
const LUMP: SurfaceLook = { color: [1, 1, 1], roughness: 0.7, soft: 0.15 };
const LARVA_SEGMENTS = 12;

/** A grown larva: a legless, curved, ringed grub about 3 mm long, lying on its back. */
export function buildLarva(detail = 1): BufferGeometry {
  const stations: Station[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = 0.16 + 0.42 * Math.sin(Math.PI * (0.12 + 0.8 * t)) ** 0.9;
    stations.push({ z: 1.4 - 2.8 * t, y: 0.35 + 0.75 * (1 - t) ** 3, rx: r, ry: r * 0.92 });
  }
  const mesh = new SurfaceMesh(detail);
  addLoft(mesh, stations, {
    rings: 60,
    sides: 20,
    round: [0.12, 0.16],
    relief: (u) => 1 - 0.07 * Math.abs(Math.cos(u * Math.PI * LARVA_SEGMENTS)) ** 6,
    look: () => LARVA,
  });
  return mesh.build();
}

function oval(length: number, radius: number, look: SurfaceLook, detail: number): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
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

export function buildEgg(detail = 1): BufferGeometry {
  return oval(0.62, 0.17, EGG, detail);
}

/** A pupa in its silk cocoon. */
export function buildCocoon(detail = 1): BufferGeometry {
  return oval(3.1, 0.66, COCOON, detail);
}

/** A drop of honeydew or resin, about 0.9 mm, flattened by its weight. */
export function buildHoneydew(): BufferGeometry {
  return oval(0.9, 0.38, HONEYDEW, 0.7);
}

/** A crumb of insect, seed or needle, about 0.9 mm. */
export function buildLump(): BufferGeometry {
  const geometry = buildGrain(14, 1, 0.6);
  geometry.scale(0.9, 0.9, 0.9).translate(0, 0.3, 0);
  const count = geometry.getAttribute('position').count;
  const fill = (values: readonly number[]) =>
    new BufferAttribute(
      Float32Array.from(
        { length: count * values.length },
        (_, i) => values[i % values.length] ?? 0,
      ),
      values.length,
    );
  geometry.setAttribute('color', fill(LUMP.color));
  geometry.setAttribute('surface', fill([LUMP.roughness, LUMP.soft]));
  return geometry;
}
