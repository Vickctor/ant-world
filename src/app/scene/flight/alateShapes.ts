import type { BufferGeometry } from '@view3d/gfx/three';
import { CritterMesh } from '../forest/life/critterShapes';
import { clearWing } from '../forest/life/flyerShapes';
import type { Vec3 } from '../forest/undergrowth/meshMath';

const BROWN: Vec3 = [0.045, 0.026, 0.016];
const DARK: Vec3 = [0.018, 0.013, 0.01];
const LIMB: Vec3 = [0.11, 0.06, 0.032];
const WING: Vec3 = [0.42, 0.42, 0.38];
const VEIN: Vec3 = [0.2, 0.15, 0.1];
const FOLD_SIDES = 10;

interface Body {
  readonly thorax: Vec3;
  readonly gaster: Vec3;
  readonly head: Vec3;
  /** The wing's length and breadth (mm). */
  readonly wing: number;
  readonly broad: number;
}

/** The black garden ant's winged queen, 9 mm, and the slight male, 4.5 mm. */
const BODIES = {
  queen: { thorax: [1.75, 1.25, 1.2], gaster: [2.6, 1.45, 1.5], head: [0.85, 0.7, 0.95] },
  male: { thorax: [0.95, 0.65, 0.55], gaster: [1.25, 0.5, 0.5], head: [0.42, 0.36, 0.42] },
} as const satisfies Record<string, Omit<Body, 'wing' | 'broad'>>;
const WINGS = { queen: { wing: 10, broad: 1.9 }, male: { wing: 4.8, broad: 0.95 } } as const;

export type AlateSex = keyof typeof BODIES;

/** A winged ant facing +x, its feet at y = 0: its wings laid back, or out to the sides to beat. */
export function alateShape(sex: AlateSex, flying: boolean): BufferGeometry {
  const body: Body = { ...BODIES[sex], ...WINGS[sex] };
  const { thorax, gaster, head, wing, broad } = body;
  const mesh = new CritterMesh();
  const high = thorax[1] * 1.9;
  mesh.ball([0, high, 0], thorax, BROWN);
  const waist = -thorax[0] - 0.2 * thorax[1];
  mesh.ball([waist, high * 0.85, 0], [0.25 * thorax[1], 0.55 * thorax[1], 0.4 * thorax[1]], BROWN);
  mesh.ball([waist - gaster[0], high * 0.88, 0], gaster, (x) =>
    Math.sin((x * 7) / gaster[0]) > 0.75 ? BROWN : DARK,
  );
  const nose = thorax[0] + head[0] * 0.75;
  mesh.ball([nose, high * 0.95, 0], head, DARK);
  for (const side of [-1, 1] as const) {
    feeler(mesh, side, nose, high, head);
    legs(mesh, side, thorax, high, flying);
    if (flying) {
      const y = high + thorax[1] * 0.75;
      clearWing(mesh, side, { x: thorax[0] * 0.3, y, long: wing, broad, back: wing * 0.25 });
      const hind = { long: wing * 0.68, broad: broad * 0.75, back: wing * 0.3 };
      clearWing(mesh, side, { x: -thorax[0] * 0.3, y: y - 0.05, ...hind });
    } else foldedWing(mesh, side, body, high + thorax[1] * 0.8);
  }
  return mesh.build();
}

function feeler(mesh: CritterMesh, side: -1 | 1, x: number, y: number, head: Vec3): void {
  const elbow: Vec3 = [x + head[0] * 1.5, y + head[1] * 0.9, side * head[2] * 1.3];
  mesh.rod([x + head[0] * 0.6, y + head[1] * 0.4, side * head[2] * 0.4], elbow, 0.08, LIMB);
  mesh.rod(elbow, [x + head[0] * 3, y - head[1] * 0.3, side * head[2] * 1.7], 0.09, LIMB);
}

/** Three legs a side: standing, or trailing in the air. */
function legs(mesh: CritterMesh, side: -1 | 1, thorax: Vec3, high: number, flying: boolean): void {
  const out = thorax[0] * 1.5;
  for (const at of [0.6, 0, -0.6]) {
    const hip: Vec3 = [at * thorax[0], high - thorax[1] * 0.7, side * thorax[2] * 0.5];
    const knee: Vec3 = [at * thorax[0] * 2, high * (flying ? 0.5 : 1.1), side * out * 0.8];
    const foot: Vec3 = [
      at * thorax[0] * 3 - (flying ? 1 : 0),
      0,
      side * out * (flying ? 0.7 : 1.3),
    ];
    const step = flying ? 0 : 0.5 * (at === 0 ? -side : side);
    mesh.rod(hip, knee, 0.11, LIMB, [0, step * 0.4]);
    mesh.rod(knee, foot, 0.08, LIMB, [step * 0.4, step]);
  }
}

/** A wing at rest: laid back over the hind body, a little out to its side. */
function foldedWing(mesh: CritterMesh, side: -1 | 1, { wing, broad }: Body, y: number): void {
  const root: Vec3 = [0.1 * wing, y, side * 0.2];
  const points: number[] = [...root];
  const triangles: number[] = [];
  for (let k = 0; k <= FOLD_SIDES; k++) {
    const a = (k / FOLD_SIDES) * Math.PI * 2;
    const along = 0.5 - 0.5 * Math.cos(a);
    const across = Math.sin(a) * broad * 0.5 * (0.4 + 0.6 * along);
    const z = side * (0.25 + along * broad * 0.75) + across;
    // Like a roof over the hind body, so that it is seen from the side too.
    points.push(root[0] - along * wing, y + (0.6 * along - 0.38 * side * z) * broad, z);
    if (k > 0) triangles.push(0, k, k + 1);
  }
  mesh.add(points, triangles, (_x, _y, z) => (Math.abs(z) < 0.35 ? VEIN : WING));
}
