import { Color } from '../gfx/three';
import { ANT_LOOKS, ANT_PARTS, type AntLook, type AntPart } from './antColors';
import type { CrowdCoat, CrowdMeshData, CrowdShell } from './crowdMesh';

/** One body part's skin: roughness, and how much light shines through (0 … 1). */
type Skin = readonly [roughness: number, light: number];

/** What an insect is covered with (MR-06): its parts' skin, and the coat over all of them. */
interface InsectShell {
  readonly body: Skin;
  readonly parts?: Partial<Record<AntPart, Skin>>;
  readonly coat: CrowdCoat;
  /** How far the colour strays from place to place. */
  readonly mottle: number;
}

const BRISTLY: CrowdCoat = { metalness: 0, clearcoat: 0, sheen: 0.7 };
const SOFT: CrowdCoat = { metalness: 0, clearcoat: 0.12, sheen: 0.25 };

/** The insects' shells, by their asset: hard and shining, leathery, dusty, soft or downy. */
const INSECT_SHELLS: Readonly<Record<string, InsectShell>> = {
  prey_beetle: {
    body: [0.27, 0.02],
    parts: { limb: [0.4, 0.2] },
    coat: { metalness: 0.35, clearcoat: 0.7, sheen: 0 },
    mottle: 0.08,
  },
  prey_carabus: {
    body: [0.24, 0.02],
    parts: { limb: [0.38, 0.12], marking: [0.2, 0] },
    coat: { metalness: 0.7, clearcoat: 0.8, sheen: 0 },
    mottle: 0.1,
  },
  prey_elater: {
    body: [0.42, 0.03],
    parts: { limb: [0.45, 0.15] },
    coat: { metalness: 0, clearcoat: 0.35, sheen: 0.35 },
    mottle: 0.12,
  },
  prey_nymph: {
    body: [0.5, 0.08],
    parts: { belly: [0.5, 0.25], limb: [0.42, 0.08] },
    coat: { metalness: 0, clearcoat: 0.25, sheen: 0.1 },
    mottle: 0.16,
  },
  prey_larva: {
    body: [0.66, 0.14],
    parts: { limb: [0.42, 0.05], joint: [0.35, 0] },
    coat: SOFT,
    mottle: 0.16,
  },
  prey_caterpillar: {
    body: [0.46, 0.55],
    parts: { joint: [0.28, 0.08], limb: [0.36, 0.3] },
    coat: SOFT,
    mottle: 0.12,
  },
  prey_grub: {
    body: [0.4, 0.75],
    parts: { joint: [0.26, 0.1], limb: [0.34, 0.25] },
    coat: SOFT,
    mottle: 0.1,
  },
  prey_spider: {
    body: [0.78, 0.06],
    parts: { limb: [0.62, 0.18], mandible: [0.3, 0] },
    coat: BRISTLY,
    mottle: 0.28,
  },
};

const EYE = ANT_PARTS.indexOf('eye');
const GLINT = ANT_PARTS.indexOf('glint');
const EYE_SKIN: Skin = [0.12, 0];

/** Gives a modelled insect's mesh its own shell; an animal without one stays plain. */
export function shelled(id: string, mesh: CrowdMeshData): CrowdMeshData {
  const look = INSECT_SHELLS[id];
  return look ? { ...mesh, shell: shellOf(look, mesh, softColours(id, mesh)) } : mesh;
}

function shellOf(look: InsectShell, mesh: CrowdMeshData, soft: Float32Array): CrowdShell {
  const count = mesh.positions.length / 3;
  const tint = new Float32Array(count * 3);
  const surface = new Float32Array(count * 2);
  const skins = ANT_PARTS.map((part) => look.parts?.[part] ?? look.body);
  for (let v = 0; v < count; v++) {
    const part = mesh.bonePart[v * 2 + 1] ?? 0;
    const eye = part === EYE || part === GLINT;
    const [roughness, light] = eye ? EYE_SKIN : (skins[part] ?? look.body);
    const shade = eye ? 1 : 1 + look.mottle * mottling(mesh.positions, v * 3);
    for (let c = v * 3; c < v * 3 + 3; c++) tint[c] = shade * (soft[c] ?? 1);
    surface[v * 2] = roughness;
    surface[v * 2 + 1] = light;
  }
  return { tint, surface, coat: look.coat };
}

/** The parts that are one skin: their colours run into each other. */
const SKIN_PARTS: ReadonlySet<number> = new Set(
  (['body', 'bodyLight', 'belly', 'marking'] as const).map((part) => ANT_PARTS.indexOf(part)),
);
/** How many triangles far the colours run, on a fine mesh and on a coarse one. */
const RUNS = { fine: 2, coarse: 1, fineFrom: 5_000 } as const;

/**
 * The mesh is painted face by face; this blurs the borders of its skin's colours. Three floats
 * per vertex: what to multiply the part's own colour by.
 */
function softColours(id: string, mesh: CrowdMeshData): Float32Array {
  const table = ANT_PARTS.map((part) => new Color(ANT_LOOKS[id as AntLook][part]).toArray());
  const { place, places } = welded(mesh.positions);
  const own = (v: number, c: number): number => table[mesh.bonePart[v * 2 + 1] ?? 0]?.[c] ?? 1;
  const isSkin = (v: number): boolean => SKIN_PARTS.has(mesh.bonePart[v * 2 + 1] ?? 0);
  const count = place.length;
  const colour = new Float32Array(count * 3);
  for (let i = 0; i < colour.length; i++) colour[i] = own(Math.floor(i / 3), i % 3);
  const runs = mesh.triangleCount > RUNS.fineFrom ? RUNS.fine : RUNS.coarse;
  for (let run = 0; run < runs; run++) blur(colour, place, places, isSkin);
  for (let i = 0; i < colour.length; i++) {
    const v = Math.floor(i / 3);
    colour[i] = isSkin(v) ? (colour[i] ?? 1) / own(v, i % 3) : 1;
  }
  return colour;
}

/** Gives each place the mean colour of the triangles round it. */
function blur(
  colour: Float32Array,
  place: Uint32Array,
  places: number,
  isSkin: (vertex: number) => boolean,
): void {
  const sum = new Float32Array(places * 3);
  const parts = new Uint32Array(places);
  for (let v = 0; v < place.length; v++) {
    if (!isSkin(v)) continue;
    const to = place[v] ?? 0;
    for (let corner = v - (v % 3), k = 0; k < 3; corner++, k++) {
      addColour(sum, to * 3, colour, corner * 3);
    }
    parts[to] = (parts[to] ?? 0) + 3;
  }
  for (let v = 0; v < place.length; v++) {
    if (!isSkin(v)) continue;
    const from = place[v] ?? 0;
    colour.fill(0, v * 3, v * 3 + 3);
    addColour(colour, v * 3, sum, from * 3, 1 / Math.max(1, parts[from] ?? 1));
  }
}

function addColour(
  to: Float32Array,
  at: number,
  from: Float32Array,
  read: number,
  share = 1,
): void {
  for (let c = 0; c < 3; c++) to[at + c] = (to[at + c] ?? 0) + (from[read + c] ?? 0) * share;
}

/** Corners this near (1 / mm) are one place. */
const PLACES_PER_MM = 500;

/**
 * Numbers the corners' places: corners at the same place get the same number. A hash table of
 * corners, open addressing: a model has tens of thousands of them.
 */
function welded(positions: Float32Array): { place: Uint32Array; places: number } {
  const count = positions.length / 3;
  const grid = new Int32Array(positions.length);
  for (let i = 0; i < grid.length; i++) grid[i] = Math.round((positions[i] ?? 0) * PLACES_PER_MM);
  const place = new Uint32Array(count);
  const mask = 2 ** Math.ceil(Math.log2(Math.max(2, count * 2))) - 1;
  /** The first corner at each place, plus 1; 0: a free slot. */
  const slots = new Uint32Array(mask + 1);
  let places = 0;
  for (let v = 0; v < count; v++) {
    let slot = placeHash(grid, v * 3) & mask;
    while (slots[slot] && !samePlace(grid, v * 3, ((slots[slot] ?? 1) - 1) * 3)) {
      slot = (slot + 1) & mask;
    }
    const first = slots[slot] ?? 0;
    place[v] = first ? (place[first - 1] ?? 0) : places++;
    if (!first) slots[slot] = v + 1;
  }
  return { place, places };
}

function placeHash(grid: Int32Array, at: number): number {
  const mixed =
    Math.imul(grid[at] ?? 0, 73_856_093) ^
    Math.imul(grid[at + 1] ?? 0, 19_349_663) ^
    Math.imul(grid[at + 2] ?? 0, 83_492_791);
  return (mixed ^ (mixed >>> 15)) >>> 0;
}

function samePlace(grid: Int32Array, a: number, b: number): boolean {
  return grid[a] === grid[b] && grid[a + 1] === grid[b + 1] && grid[a + 2] === grid[b + 2];
}

/** Soft patches of light and dark over the body, −1 … 1; the same place always gets the same. */
function mottling(positions: Float32Array, at: number): number {
  const x = positions[at] ?? 0;
  const y = positions[at + 1] ?? 0;
  const z = positions[at + 2] ?? 0;
  const coarse = Math.sin(x * 4.1 + Math.sin(z * 2.7)) * Math.sin(z * 3.3 + y * 2.9);
  const fine = Math.sin(x * 11.3 + z * 4.7) * Math.sin(z * 12.9 - y * 9.1 + x * 3.1);
  return 0.6 * coarse + 0.4 * fine;
}
