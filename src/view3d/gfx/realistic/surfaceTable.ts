/**
 * What each cell of the palette is made of (MR-04, ADR-0116): the palette gives a face its colour,
 * this table how it takes the light. A slot missing here is `PLAIN`. The names and cells are
 * those of assets-src/pipeline/hvart/palette.py; tests/assets/palette.test.ts compares them.
 */
export interface Surface {
  /** Its column and row on the palette. */
  readonly cell: readonly [number, number];
  /** 0 mirror … 1 dull. */
  readonly rough: number;
  /** How much of the scanned grain shows on it. */
  readonly grain: number;
  /** How much light shines through it (a leaf, a petal, a drop). */
  readonly through: number;
  /** How far the season's green takes it over: a living plant 1, a dry leaf 0. */
  readonly plant: number;
  /** How deep the bark's furrows are; 0: not bark. */
  readonly bark: number;
  /** Its leaves fall in autumn. */
  readonly falls: number;
  /** How gladly moss grows on it. */
  readonly moss: number;
  /** A birch's level black scars. */
  readonly scars: number;
}

export const PALETTE_CELLS = 16;

type Look = Partial<Omit<Surface, 'cell'>>;

export const PLAIN: Omit<Surface, 'cell'> = {
  rough: 0.85,
  grain: 0.35,
  through: 0,
  plant: 0,
  bark: 0,
  falls: 0,
  moss: 0,
  scars: 0,
};

const GLOSSY: Look = { rough: 0.32, grain: 0.08 };
const FLESH: Look = { rough: 0.55, grain: 0.18 };
const DROP: Look = { rough: 0.12, grain: 0, through: 0.5 };
const LEAF: Look = { rough: 0.68, grain: 0, through: 1, plant: 1, falls: 1 };
const HERB: Look = { ...LEAF, falls: 0 };
const NEEDLE: Look = { rough: 0.5, grain: 0, through: 0.45, plant: 0.35 };
const DRY_LEAF: Look = { rough: 0.78, grain: 0, through: 0.45 };
const PETAL: Look = { rough: 0.6, grain: 0, through: 0.9 };
const BARK: Look = { rough: 0.94, grain: 0.3, bark: 1, moss: 1 };
const STONE: Look = { rough: 0.82, grain: 0.8 };
const EARTH: Look = { rough: 0.96, grain: 1 };
const WAX: Look = { rough: 0.4, grain: 0.05, through: 0.3 };

const at = (column: number, row: number, look: Look): Surface => ({
  ...PLAIN,
  ...look,
  cell: [column, row],
});

export const SURFACES = {
  honey: at(0, 0, DROP),
  honey_light: at(1, 0, DROP),
  honey_dark: at(2, 0, DROP),
  biscuit: at(3, 0, { grain: 0.9 }),
  biscuit_light: at(4, 0, { grain: 0.9 }),
  biscuit_dark: at(5, 0, { grain: 0.9 }),
  seed: at(6, 0, { rough: 0.45, grain: 0.15 }),
  seed_dark: at(7, 0, { rough: 0.45, grain: 0.15 }),
  elaiosome: at(8, 0, WAX),
  apple_flesh: at(9, 0, FLESH),
  apple_flesh_dark: at(10, 0, FLESH),
  apple_skin: at(11, 0, GLOSSY),
  apple_skin_light: at(12, 0, GLOSSY),
  insect_body: at(0, 1, GLOSSY),
  insect_body_light: at(1, 1, GLOSSY),
  insect_eye: at(2, 1, GLOSSY),
  insect_wing: at(3, 1, { rough: 0.15, grain: 0, through: 0.6 }),
  insect_leg: at(4, 1, GLOSSY),
  insect_belly: at(5, 1, FLESH),
  soil: at(0, 2, EARTH),
  soil_light: at(1, 2, EARTH),
  soil_dark: at(2, 2, EARTH),
  bark_pine_dark: at(3, 2, BARK),
  bark_pine: at(4, 2, BARK),
  bark_pine_light: at(5, 2, { ...BARK, moss: 0.55 }),
  bark_pine_high: at(6, 2, { ...BARK, bark: 0.5, moss: 0 }),
  bark_oak_dark: at(7, 2, BARK),
  bark_oak: at(8, 2, BARK),
  bark_oak_light: at(9, 2, BARK),
  bark_beech_dark: at(10, 2, { ...BARK, bark: 0.12 }),
  bark_beech: at(11, 2, { ...BARK, rough: 0.8, bark: 0.12, moss: 0.7 }),
  bark_beech_light: at(12, 2, { ...BARK, bark: 0.12 }),
  bark_birch_dark: at(13, 2, BARK),
  bark_birch: at(14, 2, { ...BARK, rough: 0.72, bark: 0.14, moss: 0.4, scars: 1 }),
  bark_birch_light: at(15, 2, { ...BARK, bark: 0.14, scars: 1 }),
  stone: at(0, 3, STONE),
  stone_light: at(1, 3, STONE),
  stone_dark: at(2, 3, STONE),
  stone_shade: at(12, 3, { ...STONE, moss: 1 }),
  moss: at(3, 3, { rough: 0.95, grain: 0.9, through: 0.5, plant: 0.35 }),
  moss_light: at(4, 3, { rough: 0.95, grain: 0.9, through: 0.5, plant: 0.35 }),
  wood_pale: at(5, 3, { rough: 0.9, grain: 0.6 }),
  wood_rotten: at(6, 3, { ...BARK, bark: 0.45, moss: 0.6 }),
  wood_rotten_dark: at(7, 3, { ...BARK, bark: 0.45 }),
  wood_hollow: at(8, 3, { rough: 1, grain: 0.6 }),
  bracket: at(9, 3, { rough: 0.7, grain: 0.4 }),
  bracket_rim: at(10, 3, { rough: 0.7, grain: 0.3, through: 0.2 }),
  lichen: at(11, 3, { rough: 0.95, grain: 0.8 }),
  waste: at(0, 4, EARTH),
  waste_light: at(1, 4, EARTH),
  husk: at(2, 4, { rough: 0.6, grain: 0.3, through: 0.2 }),
  fern: at(3, 4, HERB),
  fern_dark: at(4, 4, HERB),
  petal_yellow: at(5, 4, PETAL),
  petal_blue: at(6, 4, PETAL),
  petal_violet: at(7, 4, PETAL),
  petal_red: at(8, 4, PETAL),
  petal_white: at(9, 4, PETAL),
  petal_orange: at(10, 4, PETAL),
  mushroom_cap: at(11, 4, { rough: 0.42, grain: 0.2, through: 0.1 }),
  mushroom_stalk: at(12, 4, { rough: 0.8, grain: 0.35, through: 0.2 }),
  leaf_brown: at(0, 5, DRY_LEAF),
  leaf_brown_dark: at(1, 5, DRY_LEAF),
  leaf_yellow: at(2, 5, DRY_LEAF),
  leaf_yellow_dark: at(3, 5, DRY_LEAF),
  leaf_orange: at(4, 5, DRY_LEAF),
  leaf_orange_dark: at(5, 5, DRY_LEAF),
  leaf_vein: at(6, 5, DRY_LEAF),
  leaf_copper: at(7, 5, DRY_LEAF),
  leaf_copper_dark: at(8, 5, DRY_LEAF),
  needle_dry: at(9, 5, DRY_LEAF),
  needle_dry_light: at(10, 5, DRY_LEAF),
  cone: at(11, 5, { rough: 0.85, grain: 0.4 }),
  cone_light: at(12, 5, { rough: 0.85, grain: 0.4 }),
  plant_green: at(0, 6, LEAF),
  plant_green_light: at(1, 6, LEAF),
  plant_green_dark: at(2, 6, LEAF),
  stalk: at(3, 6, { ...HERB, through: 0.4 }),
  dandelion: at(4, 6, PETAL),
  dandelion_deep: at(5, 6, PETAL),
  seed_white: at(6, 6, PETAL),
  needle_green: at(7, 6, NEEDLE),
  needle_green_dark: at(8, 6, NEEDLE),
  foliage_oak: at(9, 6, LEAF),
  foliage_fruit: at(10, 6, LEAF),
  foliage_berry: at(11, 6, LEAF),
  foliage_pale: at(12, 6, LEAF),
  foliage_red: at(13, 6, { ...LEAF, plant: 0.4 }),
  twig: at(14, 6, { ...BARK, bark: 0.7, moss: 0.3 }),
  twig_dark: at(15, 6, { ...BARK, bark: 0.7, moss: 0.3 }),
  brood: at(0, 7, WAX),
  brood_light: at(1, 7, WAX),
  brood_shade: at(2, 7, WAX),
  brood_gut: at(3, 7, WAX),
  cocoon: at(4, 7, { rough: 0.8, grain: 0.2, through: 0.2 }),
  cocoon_light: at(5, 7, { rough: 0.8, grain: 0.2, through: 0.2 }),
  cocoon_dark: at(6, 7, { rough: 0.8, grain: 0.2, through: 0.2 }),
  cocoon_spot: at(7, 7, { rough: 0.8, grain: 0.2 }),
  neutral: at(15, 7, {}),
} as const satisfies Record<string, Surface>;

export type SurfaceName = keyof typeof SURFACES;

/**
 * The creatures' rows from here on (palette.py `PREY_ROWS`), for the killed ones (MR-06): hard and
 * shining, leathery, soft, or a spider's downy skin. The living have `insectShells.ts`.
 */
const CREATURE_ROW = 8;
const SOFT_SKIN: Look = { rough: 0.45, grain: 0.05, through: 0.35 };
const CREATURE_ROWS: readonly Look[] = [
  GLOSSY,
  { rough: 0.25, grain: 0.04 },
  { rough: 0.5, grain: 0.1, through: 0.08 },
  { rough: 0.66, grain: 0.15, through: 0.1 },
  SOFT_SKIN,
  { rough: 0.8, grain: 0.3 },
  { rough: 0.22, grain: 0.04 },
  { ...SOFT_SKIN, through: 0.5 },
];

/** The middle of a slot's cell, as a UV (v = 0 at the top): a plain face of its colour. */
export function cellUv(name: SurfaceName): [number, number] {
  return placeUv(name, 0.5, 0.5);
}

/** A place inside a slot's cell (0 … 1 from its left and top): palette.py `uv_in`. */
export function placeUv(name: SurfaceName, x: number, y: number): [number, number] {
  const [column, row] = SURFACES[name].cell;
  return [(column + x) / PALETTE_CELLS, (row + y) / PALETTE_CELLS];
}

/**
 * The table as two images of `PALETTE_CELLS`² RGBA bytes: roughness, grain, light through, plant;
 * and bark, falling, moss, scars.
 */
export function surfaceImages(): { readonly skin: Uint8Array; readonly wood: Uint8Array } {
  const size = PALETTE_CELLS * PALETTE_CELLS * 4;
  const skin = new Uint8Array(size);
  const wood = new Uint8Array(size);
  const write = (cell: number, s: Omit<Surface, 'cell'>): void => {
    skin.set([s.rough, s.grain, s.through, s.plant].map(byte), cell * 4);
    wood.set([s.bark, s.falls, s.moss, s.scars].map(byte), cell * 4);
  };
  for (let cell = 0; cell < PALETTE_CELLS * PALETTE_CELLS; cell++) {
    const creature = CREATURE_ROWS[Math.floor(cell / PALETTE_CELLS) - CREATURE_ROW];
    write(cell, { ...PLAIN, ...creature });
  }
  for (const surface of Object.values<Surface>(SURFACES)) {
    write(surface.cell[1] * PALETTE_CELLS + surface.cell[0], surface);
  }
  return { skin, wood };
}

function byte(share: number): number {
  return Math.round(Math.min(1, Math.max(0, share)) * 255);
}
