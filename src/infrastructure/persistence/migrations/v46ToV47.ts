import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** The old garden patch and the forest round it (mm); the patch stays centred. */
const OLD_SIDE_MM = 500;
const NEW_SIDE_MM = 2_000;
/** The surface navigation's and the height grid's cell (mm). */
const CELL_MM = 5;
/** The sight's square (mm). */
const SIGHT_MM = 20;
const SURFACE_REGION = 0;
/** The parts of the world that hold navigation cells: the ants at work, prey, the dead. */
const CELL_HOLDERS = ['labor', 'prey', 'colony'] as const;

const OLD_CELLS = OLD_SIDE_MM / CELL_MM;
const NEW_CELLS = NEW_SIDE_MM / CELL_MM;
const SHIFT = (NEW_CELLS - OLD_CELLS) / 2;

/**
 * Schema 47 (M7-02, ADR-0088): the garden patch becomes the clearing in the middle of a
 * 2 × 2 m forest. Nothing of the colony is lost; what was counted on the patch's grids moves
 * to the same place on the forest's:
 * - every surface cell (ants, their targets and goals, prey, corpses) shifts to the middle;
 * - the raised soil of the mound keeps its samples, on the larger height grid;
 * - the squares the colony walked keep their times, spread over the larger sight grid;
 * - the moisture starts afresh on the larger grid (the load does that by itself).
 */
export const V46_TO_V47: Migration = {
  from: 46,
  to: 47,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const world: Raw = { ...raw.world };
    for (const key of CELL_HOLDERS) if (key in world) world[key] = shiftCells(world[key]);
    return {
      ...raw,
      world: {
        ...world,
        ...(isObject(world.mound) ? { mound: moveMound(world.mound) } : {}),
        ...(isObject(world.sight) ? { sight: moveSight(world.sight) } : {}),
      },
    };
  },
};

/** A surface cell of the patch's grid on the forest's. */
export function forestCell(cell: number): number {
  const i = cell % OLD_CELLS;
  const j = Math.floor(cell / OLD_CELLS);
  return i + SHIFT + (j + SHIFT) * NEW_CELLS;
}

/** Every object below `value` standing on the surface gets its cells moved. */
function shiftCells(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shiftCells);
  if (!isObject(value) || ArrayBuffer.isView(value)) return value;
  const out: Raw = {};
  for (const [key, inner] of Object.entries(value)) out[key] = shiftCells(inner);
  if (out.region === SURFACE_REGION) {
    for (const key of ['cell', 'target'] as const) out[key] = movedCell(out[key]);
  }
  // A prey's way in and out lie on the surface whatever region it is in now.
  for (const key of ['entryCell', 'exitCell'] as const) {
    if (key in out) out[key] = movedCell(out[key]);
  }
  return out;
}

function movedCell(value: unknown): unknown {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? forestCell(value)
    : value;
}

/** The mound's raised samples on the larger height grid (samples: cells + 1 a side). */
function moveMound(mound: Raw): Raw {
  if (mound.side !== OLD_CELLS + 1 || !Array.isArray(mound.raised)) return mound;
  const raised = mound.raised.map((pair) => {
    if (!Array.isArray(pair) || typeof pair[0] !== 'number') return pair;
    const i = pair[0] % (OLD_CELLS + 1);
    const j = Math.floor(pair[0] / (OLD_CELLS + 1));
    return [i + SHIFT + (j + SHIFT) * (NEW_CELLS + 1), pair[1]];
  });
  return { ...mound, side: NEW_CELLS + 1, raised };
}

/**
 * The walked squares on the larger sight grid. The patch's squares sit half a square off the
 * forest's, so each forest square takes the latest of the patch squares it overlaps.
 */
function moveSight(sight: Raw): Raw {
  const oldSide = Math.ceil(OLD_SIDE_MM / SIGHT_MM);
  const newSide = Math.ceil(NEW_SIDE_MM / SIGHT_MM);
  const walked = sight.walked;
  if (!Array.isArray(walked) || walked.length !== oldSide * oldSide) return sight;
  const offset = (NEW_SIDE_MM - OLD_SIDE_MM) / 2 / SIGHT_MM;
  const moved = new Array<number>(newSide * newSide).fill(0);
  for (let q = 0; q < newSide; q++) {
    for (let p = 0; p < newSide; p++) {
      moved[p + q * newSide] = latestOver(walked, oldSide, p - offset, q - offset);
    }
  }
  return { ...sight, walked: moved };
}

/** The latest walk over the old squares a new square [p, p + 1) × [q, q + 1) overlaps. */
function latestOver(walked: readonly unknown[], side: number, p: number, q: number): number {
  let latest = 0;
  for (let b = Math.floor(q); b < q + 1; b++) {
    for (let a = Math.floor(p); a < p + 1; a++) {
      if (a < 0 || b < 0 || a >= side || b >= side) continue;
      const value = walked[a + b * side];
      if (typeof value === 'number' && value > latest) latest = value;
    }
  }
  return latest;
}
