import { download } from '../gfx/again';
import { FILM, FILM_FILES } from '../gfx/filmLook';
import { BufferAttribute, BufferGeometry } from '../gfx/three';
import type { SurfaceLook } from '../shapes/SurfaceMesh';
import { ANT_PARTS } from './antColors';

/** The film ant's plates (assets-src/cinematic/bake_game.py): the sculpt's normals and crevice shade on a game mesh. */
export type SculptPart = 'head' | 'mesosoma' | 'petiole' | 'gaster' | 'mandible.L' | 'mandible.R';
type Entry = readonly [offset: number, vertices: number, triangles: number] | null;
interface Header {
  readonly spanMm: number;
  readonly parts: Readonly<Record<SculptPart, readonly Entry[]>>;
}
let file: { readonly bytes: ArrayBuffer; readonly from: number; readonly head: Header } | null =
  null;

/** Loads the film's ant; without it (no network, no file) the game's usual ant is drawn. */
export async function loadSculpt(): Promise<void> {
  if (!FILM || file) return;
  const bytes = await fetched(`${FILM_FILES}ant.bin`);
  if (!bytes) return;
  const size = new DataView(bytes).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size))) as Header;
  file = { bytes, from: 4 + size, head };
}

export const sculpted = (): boolean => file !== null;

async function fetched(url: string): Promise<ArrayBuffer | null> {
  try {
    return await download(url, (response) => response.arrayBuffer());
  } catch {
    return null;
  }
}

const DARK = [0.0125, 0.0078, 0.0058] as const;
const THIN = [0.1, 0.036, 0.013] as const;
const HAIR = [0.3, 0.225, 0.14] as const;
const SHELL_ROUGHNESS = 0.36;
/** The jaws' flat faces would flash white. */
const JAW_ROUGHNESS = 0.6;
/** The skin between the gaster's plates, against what was baked: seen as pale rings. */
const GASTER_RINGS = 2.6;
const EYE = [0.006, 0.006, 0.007] as const;

/** A vertex's look by its kind in the file (1: eye, 2: hair, else shell), thinness and crevice light. */
function lookOf(kind: number, soft: number, light: number, gloss: number): SurfaceLook {
  if (kind === 1) return { color: EYE, roughness: 0.12, soft: 0, part: ANT_PARTS.indexOf('eye') };
  if (kind === 2) {
    return { color: HAIR, roughness: 0.45, soft: 1, part: ANT_PARTS.indexOf('bodyLight') };
  }
  const shade = 0.25 + 0.75 * light;
  const at = (k: 0 | 1 | 2) => (DARK[k] + (THIN[k] - DARK[k]) * soft) * shade;
  return {
    color: [at(0), at(1), at(2)],
    roughness: gloss + 0.42 * (1 - light),
    soft: 0.06 + 0.6 * soft,
    part: ANT_PARTS.indexOf('body'),
  };
}

/** The film's `part` for detail `level`; null where it has none. */
export function sculptOf(part: SculptPart, level: number): BufferGeometry | null {
  const entry = file?.head.parts[part][level];
  if (!file || !entry) return null;
  const [offset, count, triangles] = entry;
  const at = file.from + offset;
  const places = new Int16Array(file.bytes.slice(at, at + count * 6));
  const turns = new Int8Array(file.bytes, at + count * 6, count * 3);
  const pad = (4 - ((count * 9) % 4)) % 4;
  const extraAt = at + count * 9 + pad;
  const extra = new Uint8Array(file.bytes, extraAt, count * 4);
  const corners = new Uint16Array(
    file.bytes.slice(extraAt + count * 4, extraAt + count * 4 + triangles * 6),
  );
  const [position, normal, color] = [0, 0, 0].map(() => new Float32Array(count * 3)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const surface = new Float32Array(count * 2);
  const parts = new Float32Array(count);
  const rings = part === 'gaster' ? GASTER_RINGS : 1;
  const gloss = part.startsWith('mandible') ? JAW_ROUGHNESS : SHELL_ROUGHNESS;
  for (let k = 0; k < count * 3; k++) {
    position[k] = ((places[k] ?? 0) / 32767) * file.head.spanMm;
    normal[k] = (turns[k] ?? 0) / 127;
  }
  for (let v = 0; v < count; v++) {
    const soft = Math.min(1, ((extra[v * 4] ?? 0) / 255) * rings);
    const look = lookOf(extra[v * 4 + 2] ?? 0, soft, (extra[v * 4 + 1] ?? 0) / 255, gloss);
    color.set(look.color, v * 3);
    surface.set([look.roughness, look.soft], v * 2);
    parts[v] = look.part ?? 0;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setAttribute('surface', new BufferAttribute(surface, 2));
  geometry.setAttribute('part', new BufferAttribute(parts, 1));
  geometry.setIndex(new BufferAttribute(new Uint32Array(corners), 1));
  return geometry;
}
