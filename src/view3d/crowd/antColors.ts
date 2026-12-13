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
 * no Blender work. Row 0 must match palette row 8 (assets-src/pipeline/hvart/palette.py), which
 * the Blender previews use; tests/assets checks that.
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
] as const;

export type AntPart = (typeof ANT_PARTS)[number];

/** The palette row of the generated ant's UVs (rows 8–15 are for runtime rows). */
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
  },
} as const satisfies Record<string, Record<AntPart, string>>;

export type AntLook = keyof typeof ANT_LOOKS;

/** Row of each look in the colour table (the instance's `iLook.x` byte). */
export const ANT_LOOK_ROWS: Readonly<Record<AntLook, number>> = { lasiusNigerWorker: 0 };

const TABLE_ROWS = 8;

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
  if (row !== ANT_PALETTE_ROW || column < 0 || column >= ANT_PARTS.length) {
    return ANT_PARTS.indexOf('body');
  }
  return column;
}
