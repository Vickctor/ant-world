import {
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  NearestFilter,
  RGBAFormat,
} from '../gfx/three';

/**
 * Ant colours (docs/ASSETS.md "Stílus"): one column per body part, one row per species or
 * look. The mesh says which part a vertex is (its palette column in row 8, or the
 * placeholder's part), the instance says which row; so a new species is a new row here, with
 * no Blender work. Row n must match palette row 8 + n (assets-src/pipeline/hvart/palette.py), which
 * the Blender previews use; tests/assets checks that. The palette has eight such rows: the click
 * beetle's (row 8) is only here, its model is painted on the ground beetle's (M5-05b).
 */
export const ANT_PARTS = [
  'body',
  'bodyLight',
  'belly',
  'limb',
  'eye',
  'glint',
  'mandible',
  'joint',
  // The ants have none: the prey's spots and stripes (MS-08).
  'marking',
] as const;

export type AntPart = (typeof ANT_PARTS)[number];

/**
 * The palette row of the generated ant's UVs. Rows 8–15 are the creatures': each model points at
 * its own (the Blender previews show it so), and the game reads only the column.
 */
export const ANT_PALETTE_ROW = 8;
export const PALETTE_GRID = 16;

/** sRGB colours per part, by look. The owner chose this one on 2026-12-13: blackish brown. */
export const ANT_LOOKS = {
  lasiusNigerWorker: {
    body: '#2b211b',
    bodyLight: '#4a392d',
    belly: '#1d1713',
    limb: '#5a4434',
    eye: '#0f0c0b',
    glint: '#f3efe4',
    mandible: '#6b4a2f',
    joint: '#3b2d23',
    marking: '#2b211b',
  },
  // The garden's living insects (MS-08), by their asset's id.
  prey_beetle: {
    body: '#26312e',
    bodyLight: '#3b5548',
    belly: '#171a1b',
    limb: '#9a6533',
    eye: '#0c0c0d',
    glint: '#f3efe4',
    mandible: '#7a4a26',
    joint: '#5f3d20',
    marking: '#d0a04a',
  },
  prey_nymph: {
    body: '#4a3426',
    bodyLight: '#775238',
    belly: '#b5653a',
    limb: '#2b1e19',
    eye: '#6e1f18',
    glint: '#f0e4cb',
    mandible: '#8a5a38',
    joint: '#3a2a22',
    marking: '#e08a3a',
  },
  prey_larva: {
    body: '#46546b',
    bodyLight: '#667897',
    belly: '#8d9099',
    limb: '#23262d',
    eye: '#0c0c0d',
    glint: '#f3efe4',
    mandible: '#1c1f26',
    joint: '#2b303a',
    marking: '#f08a2a',
  },
  prey_caterpillar: {
    body: '#6b9130',
    bodyLight: '#86aa45',
    belly: '#a9b878',
    limb: '#9a7440',
    eye: '#17130f',
    glint: '#f7f3e2',
    mandible: '#6b4a2a',
    joint: '#8f5f2a',
    marking: '#dcdc9a',
  },
  // The wolf spider that hunts the ants (MS-11).
  prey_spider: {
    body: '#4b3a2b',
    bodyLight: '#6b543d',
    belly: '#8a7558',
    limb: '#7b6142',
    eye: '#0b0a0a',
    glint: '#f3efe4',
    mandible: '#2e2119',
    joint: '#3a2c20',
    marking: '#ad9064',
  },
  // The rare prey (M5-05b).
  prey_carabus: {
    body: '#3f7a2c',
    bodyLight: '#8fae35',
    belly: '#1d2417',
    limb: '#b5532a',
    eye: '#0c0c0d',
    glint: '#f7f3e2',
    mandible: '#6b2f1c',
    joint: '#7d3a20',
    marking: '#d3b13f',
  },
  prey_grub: {
    body: '#e3d3ae',
    bodyLight: '#f1e6cb',
    belly: '#cbb78c',
    limb: '#b9712f',
    eye: '#1a120c',
    glint: '#f7f3e2',
    mandible: '#3a2114',
    joint: '#b5652a',
    marking: '#d8c193',
  },
  prey_elater: {
    body: '#5a3a2a',
    bodyLight: '#8a5a3c',
    belly: '#2a1d17',
    limb: '#6e4a30',
    eye: '#0c0c0d',
    glint: '#f3efe4',
    mandible: '#4a2f20',
    joint: '#3f2a1e',
    marking: '#a9744a',
  },
} as const satisfies Record<string, Record<AntPart, string>>;

export type AntLook = keyof typeof ANT_LOOKS;

/** Row of each look in the colour table (the instance's `iLook.x` byte). */
export const ANT_LOOK_ROWS: Readonly<Record<AntLook, number>> = {
  lasiusNigerWorker: 0,
  prey_beetle: 1,
  prey_nymph: 2,
  prey_larva: 3,
  prey_caterpillar: 4,
  prey_spider: 5,
  prey_carabus: 6,
  prey_grub: 7,
  prey_elater: 8,
};

/** The row of the creature asset `id`: the prey have their own, the ants share the first. */
export function lookRowOf(id: string): number {
  return (ANT_LOOK_ROWS as Readonly<Record<string, number>>)[id] ?? 0;
}

const TABLE_ROWS = 10;

/**
 * The colour table as a small RGBA16F texture in linear colour, read with `textureLoad`
 * (x = part, y = look row); unused rows are magenta, so a wrong row shows at once.
 */
export function createAntColorTable(): DataTexture {
  const data = new Uint16Array(ANT_PARTS.length * TABLE_ROWS * 4);
  const color = new Color();
  for (let row = 0; row < TABLE_ROWS; row++) {
    for (let part = 0; part < ANT_PARTS.length; part++) {
      const look = Object.entries(ANT_LOOK_ROWS).find(([, r]) => r === row)?.[0] as
        | AntLook
        | undefined;
      color.set(look ? ANT_LOOKS[look][ANT_PARTS[part] as AntPart] : '#ff00ff');
      const o = (row * ANT_PARTS.length + part) * 4;
      data[o] = DataUtils.toHalfFloat(color.r);
      data[o + 1] = DataUtils.toHalfFloat(color.g);
      data[o + 2] = DataUtils.toHalfFloat(color.b);
      data[o + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const texture = new DataTexture(data, ANT_PARTS.length, TABLE_ROWS, RGBAFormat, HalfFloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** The part of a generated ant's vertex from its palette UV (glTF: v = 0 at the top). */
export function partOfUv(u: number, v: number): number {
  const column = Math.floor(u * PALETTE_GRID);
  const row = Math.floor(v * PALETTE_GRID);
  if (row < ANT_PALETTE_ROW || row >= PALETTE_GRID || column < 0 || column >= ANT_PARTS.length) {
    return ANT_PARTS.indexOf('body');
  }
  return column;
}
