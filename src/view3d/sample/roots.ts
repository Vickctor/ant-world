import { type BufferGeometry, Vector3 } from '../gfx/three';
import { randomStream } from '../shapes/noise';
import { type SurfaceLook, SurfaceMesh } from '../shapes/SurfaceMesh';
import { crowd } from './groundMeshes';
import { gardenY, nestZ } from './stage';

const BARK: SurfaceLook = { color: [0.2, 0.125, 0.07], roughness: 0.8, soft: 0.1 };
const RINGS = 60;
const SIDES = 7;

/** A root wandering down along the cut face from the turf, half sunk into the soil. */
export function buildRoot(seed: number): BufferGeometry {
  const random = randomStream(seed * 31 + 900);
  const start = crowd(random(), 120, 0.6);
  const length = 16 + 62 * random() ** 1.6;
  const radius = 0.16 + 0.75 * random() ** 3;
  const drift = (random() - 0.5) * 1.1;
  const [phase, wave] = [random() * 6, 1.5 + 3 * random()];
  const middle = (u: number, out: Vector3): Vector3 => {
    const top = gardenY(start, 0) - 0.8;
    const x = start + drift * length * u + wave * Math.sin(u * 7 + phase) * u ** 0.6;
    const y = top - length * u;
    return out.set(x, y, nestZ(x, y) + radius * 0.35);
  };
  const [here, next] = [new Vector3(), new Vector3()];
  const [along, side, up] = [new Vector3(), new Vector3(), new Vector3()];
  return new SurfaceMesh()
    .grid(
      RINGS,
      SIDES,
      (u, v, out) => {
        middle(u, here);
        middle(u + 0.01, next);
        along.subVectors(next, here).normalize();
        side.set(0, 0, 1).cross(along).normalize();
        up.crossVectors(along, side);
        const angle = v * Math.PI * 2;
        const r = radius * (1 - u * 0.85) * (1 + 0.14 * Math.sin(u * 90 + v * 9));
        out.copy(here).addScaledVector(side, Math.cos(angle) * r);
        out.addScaledVector(up, Math.sin(angle) * r);
        return BARK;
      },
      { wrap: true, flip: true },
    )
    .build();
}
