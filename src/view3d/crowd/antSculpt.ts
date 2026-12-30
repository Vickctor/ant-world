import { FILM, FILM_FILES } from '../gfx/filmLook';
import { BufferAttribute, BufferGeometry } from '../gfx/three';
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

export async function loadSculpt(): Promise<void> {
  if (!FILM || file) return;
  const bytes = await (await fetch(`${FILM_FILES}ant.bin`)).arrayBuffer();
  const size = new DataView(bytes).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size))) as Header;
  file = { bytes, from: 4 + size, head };
}
export const sculpted = (): boolean => file !== null;

const DARK = [0.0125, 0.0078, 0.0058] as const;
const THIN = [0.1, 0.036, 0.013] as const;
const HAIR = [0.42, 0.29, 0.15] as const;
const EYE = [0.006, 0.006, 0.007] as const;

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
  for (let v = 0; v < count; v++) {
    const [soft, light, kind] = [
      (extra[v * 4] ?? 0) / 255,
      (extra[v * 4 + 1] ?? 0) / 255,
      extra[v * 4 + 2],
    ];
    const shade = 0.25 + 0.75 * light;
    for (let k = 0; k < 3; k++) {
      position[v * 3 + k] = ((places[v * 3 + k] ?? 0) / 32767) * file.head.spanMm;
      normal[v * 3 + k] = (turns[v * 3 + k] ?? 0) / 127;
      const shell = (DARK[k] ?? 0) + ((THIN[k] ?? 0) - (DARK[k] ?? 0)) * soft;
      color[v * 3 + k] = kind === 1 ? (EYE[k] ?? 0) : kind === 2 ? (HAIR[k] ?? 0) : shell * shade;
    }
    surface[v * 2] = kind === 1 ? 0.12 : kind === 2 ? 0.45 : 0.36 + 0.42 * (1 - light);
    surface[v * 2 + 1] = kind === 1 ? 0 : kind === 2 ? 1 : 0.06 + 0.6 * soft;
    parts[v] = ANT_PARTS.indexOf(kind === 1 ? 'eye' : kind === 2 ? 'bodyLight' : 'body');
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
