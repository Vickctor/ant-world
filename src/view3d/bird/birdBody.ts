import { Matrix4, Quaternion, Vector3 } from '../gfx/three';
import { hash2, smoothstep } from '../shapes/noise';
import { addFeather, type BirdMesh, carriedBy, type Skin } from './BirdMesh';
import { BIRD, BONE, drawnHead, pointing } from './birdBones';
import { type Colour, PLUMAGE, plumageAt, shade, varied } from './plumage';

/** A cross-section of the body, from the tail's root over the breast to the forehead (mm). */
interface Section {
  readonly z: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

const SPINE: readonly Section[] = [
  { z: -35, y: 8.6, rx: 3.5, ry: 2.6 },
  { z: -27, y: 7.4, rx: 9.6, ry: 8.4 },
  { z: -15, y: 5.6, rx: 17, ry: 16.2 },
  { z: -1, y: 5, rx: 20.4, ry: 20.4 },
  { z: 11, y: 7.4, rx: 20.8, ry: 20.8 },
  { z: 19.8, y: 13, rx: 18.8, ry: 18.2 },
  { z: 26.6, y: 19.2, rx: 16, ry: 15.6 },
  { z: 33.4, y: 22.4, rx: 13.4, ry: 13 },
  { z: 39.6, y: 23.2, rx: 12.6, ry: 12.2 },
  { z: 44.8, y: 21.6, rx: 10.4, ry: 10.2 },
  { z: 48.8, y: 19.5, rx: 5.8, ry: 5.8 },
  { z: 50.4, y: 18.4, rx: 2, ry: 2 },
];
/** The skin's mesh, and how far under the feathers' roots it lies (mm). */
const SKIN = { rows: 44, columns: 28, under: 0.9 } as const;
/** From `body` to `neck` to `head` along the spine. */
const NECK = { from: 0.34, middle: 0.54, to: 0.74 } as const;
/** The feathers overlap: a row begins this share of a feather's length after the last one. */
const ROW_STEP = 0.34;
/** A feather's tip stands off the skin by about this share of its length. */
const LIFT = 0.1;
/** No feathers this near the eye, nor before the beak's root. */
const EYE_BARE_MM = 3.3;
const FACE_END = 0.965;

/** The head's own space as the skin is drawn, and the left eye there. */
const HEAD = drawnHead();
const LEFT_EYE = new Vector3(...BIRD.eye).applyMatrix4(HEAD);

/** The body with the neck and the head in one, all over with small feathers; the eyes and beak. */
export function addBody(mesh: BirdMesh): void {
  mesh.sheet(
    SKIN.rows,
    SKIN.columns,
    (row, column) => {
      const u = row / SKIN.rows;
      const angle = (column / SKIN.columns) * Math.PI * 2;
      const { at, normal } = surfaceAt(u, angle);
      at.addScaledVector(normal, -SKIN.under);
      return { at, normal, colour: shade(plumageAt(u, Math.cos(angle)), 0.8) };
    },
    (row) => skinAt(row / SKIN.rows),
  );
  addDown(mesh);
  addFace(mesh);
}

/** Row by row from the face to the tail, every other row shifted by half a feather. */
function addDown(mesh: BirdMesh): void {
  let feather = 0;
  let row = 0;
  for (let u = FACE_END; u > 0.03; row++) {
    const size = featherMm(u);
    const { rx, ry } = sectionAt(u);
    const { mmPerU } = surfaceAt(u, Math.PI / 2);
    const count = Math.max(6, Math.round((Math.PI * (rx + ry)) / (size * 0.42)));
    for (let k = 0; k < count; k++) {
      feather++;
      const jitter = hash2(feather, 3, 5) - 0.5;
      const angle = ((k + (row % 2) / 2 + jitter * 0.4) / count) * Math.PI * 2;
      addDownFeather(mesh, u + (jitter * size * 0.12) / mmPerU, angle, size, feather);
    }
    u -= (size * ROW_STEP) / mmPerU;
  }
}

function addDownFeather(
  mesh: BirdMesh,
  u: number,
  angle: number,
  size: number,
  feather: number,
): void {
  const { at, normal, along, mmPerU } = surfaceAt(u, angle);
  const beside = new Vector3(Math.abs(at.x), at.y, at.z);
  if (beside.distanceTo(LEFT_EYE) < EYE_BARE_MM) return;
  const long = size * (0.9 + 0.25 * hash2(feather, 11, 5));
  // Its tip lies on the skin farther back, so it follows the body over every curve.
  const tip = surfaceAt(Math.max(0, u - long / Math.max(60, mmPerU)), angle);
  const lift = LIFT * long * (0.6 + 0.8 * hash2(feather, 7, 5));
  const aslant = (hash2(feather, 9, 5) - 0.5) * 0.35 * long;
  const back = tip.at
    .addScaledVector(tip.normal, lift)
    .sub(at)
    .addScaledVector(normal.clone().cross(along), aslant);
  const base = varied(plumageAt(u, Math.cos(angle)), feather);
  addFeather(
    mesh,
    {
      at: at.addScaledVector(normal, 0.1),
      turn: pointing(back, normal),
      lengthMm: long,
      vanes: [long * 0.3, long * 0.3],
      bend: long * 0.05,
      droop: long * 0.04,
      colourAt: (across, v) => shade(base, 0.74 + 0.3 * v - 0.06 * Math.abs(across)),
      normal,
      soft: 0.85,
    },
    skinAt(u),
  );
}

/** How long the small feathers are (mm): short on the face, long on the rump. */
function featherMm(u: number): number {
  return 8 - 3.1 * smoothstep(0.45, 0.7, u) - 2.5 * smoothstep(0.7, 0.95, u);
}

function addFace(mesh: BirdMesh): void {
  for (const side of [1, -1] as const) {
    const index = side > 0 ? 0 : 1;
    const eye = LEFT_EYE.clone().setX(side * LEFT_EYE.x);
    ball(mesh, eye, 2.7, PLUMAGE.eye, 0.04, carriedBy(BONE.head));
    // The lid closes over it (`BirdRig`), drawn in its own bone's space.
    ball(mesh, new Vector3(), 2.95, PLUMAGE.lid, 0.8, carriedBy(BONE.lid + index));
  }
  beak(mesh, 1);
  beak(mesh, -1);
}

function ball(
  mesh: BirdMesh,
  middle: Vector3,
  radius: number,
  colour: Colour,
  roughness: number,
  skin: Skin,
): void {
  const [rows, columns] = [10, 14];
  mesh.sheet(
    rows,
    columns,
    (row, column) => {
      const polar = (row / rows) * Math.PI;
      const angle = (column / columns) * Math.PI * 2;
      const ring = Math.sin(polar);
      const normal = new Vector3(ring * Math.cos(angle), Math.cos(polar), ring * Math.sin(angle));
      const at = middle.clone().addScaledVector(normal, radius);
      return { at, normal, colour, roughness };
    },
    () => skin,
  );
}

/** The upper half of the beak goes with the head, the lower one (`half` −1) with the jaw. */
function beak(mesh: BirdMesh, half: 1 | -1): void {
  const upper = half > 0;
  const [, tipY, tipZ] = BIRD.beakTip;
  const [, jawY, jawZ] = BIRD.jaw;
  // In the head's space from the root to the tip; the lower half in the jaw bone's.
  const from = new Vector3(0, jawY + 0.9, jawZ - 1.5);
  const to = new Vector3(0, tipY, upper ? tipZ : tipZ - 0.8);
  const place = upper ? HEAD : new Matrix4().makeTranslation(0, -jawY, -jawZ);
  const [rows, columns] = [8, 8];
  mesh.sheet(
    rows,
    columns,
    (row, column) => {
      const t = row / rows;
      const angle = (column / columns) * Math.PI;
      const wide = (1 - t) ** 0.8;
      const [w, h] = [2.5 * wide + 0.12, (upper ? 2.3 : 1.5) * wide + 0.12];
      const at = from.clone().lerp(to, t);
      at.x += Math.cos(angle) * w;
      at.y += half * Math.sin(angle) * h + (upper ? 0.5 * Math.sin(t * Math.PI) : 0);
      const normal = new Vector3(Math.cos(angle) / w, (half * Math.sin(angle)) / h, 0.15);
      const colour = shade(PLUMAGE.beak, 1 + 0.8 * (1 - t));
      normal.transformDirection(place);
      return { at: at.applyMatrix4(place), normal, colour, roughness: 0.38 };
    },
    () => carriedBy(upper ? BONE.head : BONE.jaw),
  );
}

/** How the spine's bones share the skin at `u`. */
export function skinAt(u: number): Skin {
  if (u < NECK.middle) {
    const share = smoothstep(NECK.from, NECK.middle, u);
    return { bones: [BONE.body, BONE.neck], shares: [1 - share, share] };
  }
  const share = smoothstep(NECK.middle, NECK.to, u);
  return { bones: [BONE.neck, BONE.head], shares: [1 - share, share] };
}

function sectionAt(u: number): Section {
  const last = SPINE.length - 1;
  const at = Math.min(last - 1e-6, Math.max(0, u * last));
  const i = Math.floor(at);
  const t = at - i;
  const of = (k: number) => SPINE[Math.min(last, Math.max(0, k))] as Section;
  const [a, b, c, d] = [of(i - 1), of(i), of(i + 1), of(i + 2)];
  const curve = (key: keyof Section): number => {
    const [p, q, r, s] = [a[key], b[key], c[key], d[key]];
    const bent = (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t;
    return 0.5 * (2 * q + (r - p) * t + bent);
  };
  return { z: curve('z'), y: curve('y'), rx: curve('rx'), ry: curve('ry') };
}

/** The skin at `u`, `angle` from the back's middle (0) to the left; the way to the head. */
function surfaceAt(u: number, angle: number) {
  const point = (at: number, a: number): Vector3 => {
    const { z, y, rx, ry } = sectionAt(at);
    const up = upAt(at);
    return new Vector3(Math.sin(a) * rx, y, z).addScaledVector(up, Math.cos(a) * ry);
  };
  const step = 0.004;
  const at = point(u, angle);
  const along = point(Math.min(1, u + step), angle).sub(point(Math.max(0, u - step), angle));
  const round = point(u, angle + 0.02).sub(point(u, angle - 0.02));
  const normal = along.clone().cross(round);
  if (normal.lengthSq() < 1e-12) normal.set(0, 0, u > 0.5 ? 1 : -1);
  // Outwards, whichever way the curve bends there.
  const { z, y } = sectionAt(u);
  if (normal.dot(at.clone().sub(new Vector3(0, y, z))) < 0) normal.negate();
  const mmPerU = along.length() / (2 * step);
  return { at, normal: normal.normalize(), along: along.normalize(), mmPerU };
}

/** The back's side at `u`: square to the spine. */
function upAt(u: number): Vector3 {
  const a = sectionAt(Math.max(0, u - 0.01));
  const b = sectionAt(Math.min(1, u + 0.01));
  return new Vector3(0, b.z - a.z, a.y - b.y).normalize();
}

/** The body's skin turned nowhere: the identity, for shapes drawn in their own bone's space. */
export const UNTURNED = new Quaternion();
