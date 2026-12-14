import { type Document, type Node as GltfNode, NodeIO } from '@gltf-transform/core';
import { BONE_TABLE_BONES, TEXELS_PER_BONE } from '../../src/view3d/crowd/antRig.ts';
import type { SourceClip } from './sourceManifest.ts';

/** Bump when the bone table layout or sampling changes, so cached tables are rebaked. */
export const BAKE_VERSION = 1;
/** The bone table's sampling rate (docs/ASSETS.md): clips are made at 30 fps. */
export const TABLE_FPS = 60;
export const TABLE_ROWS = BONE_TABLE_BONES * TEXELS_PER_BONE;

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
/** Column-major 4 × 4, as glTF stores matrices. */
type Mat4 = Float64Array;

export interface TableLayout {
  /** Frames (texels) per row. */
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly clips: Readonly<Record<string, { readonly start: number; readonly frames: number }>>;
}

export interface BakedTable extends TableLayout {
  /** RGBA, `width` × `height`: per bone a rotation row, then a translation row. */
  readonly texels: Float32Array;
}

/**
 * Where each clip sits in the bone table: one after the other, resampled to TABLE_FPS. It
 * follows from the source manifest alone, so a cached table needs no rebake to be described.
 */
export function tableLayout(clips: Readonly<Record<string, SourceClip>>): TableLayout {
  const placed: Record<string, { start: number; frames: number }> = {};
  let start = 0;
  for (const [name, clip] of Object.entries(clips)) {
    const frames = Math.round((clip.frames * TABLE_FPS) / clip.fps);
    placed[name] = { start, frames };
    start += frames;
  }
  return { width: start, height: TABLE_ROWS, fps: TABLE_FPS, clips: placed };
}

/**
 * The bone table of a rigged .glb (docs/ASSETS.md, `bakeAnim`): for every clip, frame and
 * bone, the skinning transform (joint world matrix × inverse bind matrix) as a unit
 * quaternion texel and a translation texel. Clips are sampled at TABLE_FPS with glTF's linear
 * interpolation (slerp for rotations), and the loop's closing frame is left out. Bone slots
 * past `bones` stay identity.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export function bakeBoneTable(
  document: Document,
  bones: readonly string[],
  clips: Readonly<Record<string, SourceClip>>,
): BakedTable {
  if (bones.length > BONE_TABLE_BONES) {
    throw new Error(`${bones.length} bones do not fit the ${BONE_TABLE_BONES}-bone table`);
  }
  const root = document.getRoot();
  const skin = root.listSkins()[0];
  if (!skin) throw new Error('the model has no skin');
  const joints = skin.listJoints();
  const inverseBind = skin.getInverseBindMatrices();
  const jointOf = new Map(joints.map((joint, index) => [joint.getName(), index]));
  const rows = bones.map((name) => {
    const index = jointOf.get(name);
    if (index === undefined) throw new Error(`the skin has no joint '${name}'`);
    return index;
  });
  const ibm = joints.map((_, index) => {
    const values = inverseBind?.getElement(index, []) ?? identity();
    return Float64Array.from(values);
  });

  const layout = tableLayout(clips);
  const texels = new Float32Array(layout.width * layout.height * 4);
  for (let row = 0; row < BONE_TABLE_BONES; row++) {
    for (let x = 0; x < layout.width; x++) {
      texels[(row * TEXELS_PER_BONE * layout.width + x) * 4 + 3] = 1;
    }
  }

  const animations = new Map(root.listAnimations().map((a) => [a.getName(), a]));
  for (const [name, placed] of Object.entries(layout.clips)) {
    const animation = animations.get(name);
    if (!animation) throw new Error(`the model has no animation '${name}'`);
    const tracks = new Map<GltfNode, Track>();
    for (const channel of animation.listChannels()) {
      const node = channel.getTargetNode();
      const sampler = channel.getSampler();
      const path = channel.getTargetPath();
      if (!node || !sampler || (path !== 'translation' && path !== 'rotation')) continue;
      if (sampler.getInterpolation() !== 'LINEAR') {
        throw new Error(`${name}: only LINEAR animation is supported`);
      }
      const input = sampler.getInput()?.getArray();
      const output = sampler.getOutput()?.getArray();
      if (!input || !output) continue;
      const track = tracks.get(node) ?? {};
      track[path] = { times: input, values: output };
      tracks.set(node, track);
    }
    for (let frame = 0; frame < placed.frames; frame++) {
      const time = frame / TABLE_FPS;
      const world = new Map<GltfNode, Mat4>();
      for (const [slot, jointIndex] of rows.entries()) {
        const joint = joints[jointIndex] as GltfNode;
        const skinning = multiply(worldMatrix(joint, tracks, time, world), ibm[jointIndex] as Mat4);
        const [q, t] = rigid(skinning, `${name}/${bones[slot]}@${frame}`);
        const x = placed.start + frame;
        texels.set(q, (slot * TEXELS_PER_BONE * layout.width + x) * 4);
        texels.set([t[0], t[1], t[2], 0], ((slot * TEXELS_PER_BONE + 1) * layout.width + x) * 4);
      }
    }
  }
  return { ...layout, texels };
}

/** Reads a .glb and bakes it; the bytes of the half-float table (`.bin`, little-endian). */
export async function bakeGlb(
  glb: Uint8Array,
  bones: readonly string[],
  clips: Readonly<Record<string, SourceClip>>,
): Promise<Uint8Array> {
  const document = await new NodeIO().readBinary(glb);
  return toHalfBytes(bakeBoneTable(document, bones, clips).texels);
}

export function toHalfBytes(values: Float32Array): Uint8Array {
  const half = new Uint16Array(values.length);
  for (let i = 0; i < values.length; i++) half[i] = toHalf(values[i] ?? 0);
  const bytes = new Uint8Array(half.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < half.length; i++) view.setUint16(i * 2, half[i] ?? 0, true);
  return bytes;
}

// -- sampling -----------------------------------------------------------------------------------

interface Sampled {
  readonly times: ArrayLike<number>;
  readonly values: ArrayLike<number>;
}
interface Track {
  translation?: Sampled;
  rotation?: Sampled;
}

function worldMatrix(
  node: GltfNode,
  tracks: Map<GltfNode, Track>,
  time: number,
  cache: Map<GltfNode, Mat4>,
): Mat4 {
  const cached = cache.get(node);
  if (cached) return cached;
  const track = tracks.get(node);
  const t = track?.translation ? sampleVec3(track.translation, time) : node.getTranslation();
  const r = track?.rotation ? sampleQuat(track.rotation, time) : node.getRotation();
  const local = compose(t as Vec3, r as Quat, node.getScale() as Vec3);
  const parent = node.getParentNode();
  const world = parent ? multiply(worldMatrix(parent, tracks, time, cache), local) : local;
  cache.set(node, world);
  return world;
}

function segment(times: ArrayLike<number>, time: number): [number, number] {
  const last = times.length - 1;
  if (time <= (times[0] ?? 0)) return [0, 0];
  if (time >= (times[last] ?? 0)) return [last, 0];
  let i = 0;
  while (i < last - 1 && time >= (times[i + 1] ?? 0)) i++;
  const t0 = times[i] ?? 0;
  const t1 = times[i + 1] ?? t0;
  return [i, t1 > t0 ? (time - t0) / (t1 - t0) : 0];
}

function sampleVec3({ times, values }: Sampled, time: number): Vec3 {
  const [i, f] = segment(times, time);
  const out: Vec3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const a = values[i * 3 + c] ?? 0;
    const b = values[Math.min(i + 1, times.length - 1) * 3 + c] ?? a;
    out[c] = a + (b - a) * f;
  }
  return out;
}

function sampleQuat({ times, values }: Sampled, time: number): Quat {
  const [i, f] = segment(times, time);
  const j = Math.min(i + 1, times.length - 1);
  const a: Quat = [
    values[i * 4] ?? 0,
    values[i * 4 + 1] ?? 0,
    values[i * 4 + 2] ?? 0,
    values[i * 4 + 3] ?? 1,
  ];
  const b: Quat = [
    values[j * 4] ?? 0,
    values[j * 4 + 1] ?? 0,
    values[j * 4 + 2] ?? 0,
    values[j * 4 + 3] ?? 1,
  ];
  return slerp(a, b, f);
}

/** Spherical interpolation on the shorter arc, as glTF's LINEAR rotation sampling. */
export function slerp(a: Quat, b: Quat, f: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  dot *= sign;
  let wa = 1 - f;
  let wb = f * sign;
  if (dot < 0.9995) {
    const theta = Math.acos(dot);
    const s = Math.sin(theta);
    wa = Math.sin((1 - f) * theta) / s;
    wb = (Math.sin(f * theta) / s) * sign;
  }
  const out: Quat = [
    a[0] * wa + b[0] * wb,
    a[1] * wa + b[1] * wb,
    a[2] * wa + b[2] * wb,
    a[3] * wa + b[3] * wb,
  ];
  const length = Math.hypot(...out);
  return out.map((v) => v / length) as Quat;
}

// -- matrices -----------------------------------------------------------------------------------

function identity(): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function compose(t: Vec3, q: Quat, s: Vec3): Mat4 {
  const [x, y, z, w] = q;
  const m = new Float64Array(16);
  m[0] = (1 - 2 * (y * y + z * z)) * s[0];
  m[1] = 2 * (x * y + z * w) * s[0];
  m[2] = 2 * (x * z - y * w) * s[0];
  m[4] = 2 * (x * y - z * w) * s[1];
  m[5] = (1 - 2 * (x * x + z * z)) * s[1];
  m[6] = 2 * (y * z + x * w) * s[1];
  m[8] = 2 * (x * z + y * w) * s[2];
  m[9] = 2 * (y * z - x * w) * s[2];
  m[10] = (1 - 2 * (x * x + y * y)) * s[2];
  m[12] = t[0];
  m[13] = t[1];
  m[14] = t[2];
  m[15] = 1;
  return m;
}

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float64Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += (a[k * 4 + row] ?? 0) * (b[col * 4 + k] ?? 0);
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

/** Quaternion and translation of a rigid matrix; a scaled or sheared one is an error. */
function rigid(m: Mat4, label: string): [Quat, Vec3] {
  const at = (row: number, col: number): number => m[col * 4 + row] ?? 0;
  for (let col = 0; col < 3; col++) {
    const length = Math.hypot(at(0, col), at(1, col), at(2, col));
    if (Math.abs(length - 1) > 1e-3) {
      throw new Error(`${label}: the skinning transform is scaled (${length.toFixed(4)})`);
    }
  }
  const trace = at(0, 0) + at(1, 1) + at(2, 2);
  let q: Quat;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    q = [(at(2, 1) - at(1, 2)) * s, (at(0, 2) - at(2, 0)) * s, (at(1, 0) - at(0, 1)) * s, 0.25 / s];
  } else if (at(0, 0) > at(1, 1) && at(0, 0) > at(2, 2)) {
    const s = 2 * Math.sqrt(1 + at(0, 0) - at(1, 1) - at(2, 2));
    q = [0.25 * s, (at(0, 1) + at(1, 0)) / s, (at(0, 2) + at(2, 0)) / s, (at(2, 1) - at(1, 2)) / s];
  } else if (at(1, 1) > at(2, 2)) {
    const s = 2 * Math.sqrt(1 + at(1, 1) - at(0, 0) - at(2, 2));
    q = [(at(0, 1) + at(1, 0)) / s, 0.25 * s, (at(1, 2) + at(2, 1)) / s, (at(0, 2) - at(2, 0)) / s];
  } else {
    const s = 2 * Math.sqrt(1 + at(2, 2) - at(0, 0) - at(1, 1));
    q = [(at(0, 2) + at(2, 0)) / s, (at(1, 2) + at(2, 1)) / s, 0.25 * s, (at(1, 0) - at(0, 1)) / s];
  }
  // One hemisphere (w ≥ 0), so neighbouring frames and the rest pose agree in sign.
  if (q[3] < 0) q = q.map((v) => -v) as Quat;
  const length = Math.hypot(...q);
  return [q.map((v) => v / length) as Quat, [at(0, 3), at(1, 3), at(2, 3)]];
}

/** IEEE 754 binary16, round to nearest. */
export function toHalf(value: number): number {
  const floats = new Float32Array([value]);
  const bits = new Uint32Array(floats.buffer)[0] ?? 0;
  const sign = (bits >>> 16) & 0x8000;
  const exponent = ((bits >>> 23) & 0xff) - 127 + 15;
  const mantissa = bits & 0x7fffff;
  if (exponent <= 0) {
    if (exponent < -10) return sign;
    const m = (mantissa | 0x800000) >>> (1 - exponent);
    return sign | ((m + 0x1000) >>> 13);
  }
  if (exponent >= 31) return sign | 0x7c00;
  const rounded = (exponent << 10) | (mantissa >>> 13);
  return sign | (rounded + ((mantissa >>> 12) & 1));
}
