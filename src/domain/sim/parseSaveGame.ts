import { CASTES, type Caste, isAntName } from '../colony/Ant';
import type { ResourceAmounts } from '../colony/Stores';
import type { RngState } from '../core/Rng';
import { AIR, type SoilMaterialTable } from '../soil/SoilMaterial';
import { isGamePhase } from '../time/GamePhase';
import { isValidBioScaleOverride, isValidWorldScaleOverride } from '../time/TimeController';
import { type FoodItemData, isFoodKind } from '../world/FoodItem';
import type {
  SavedAnt,
  SavedColony,
  SavedFood,
  SavedTime,
  SavedVoxelGrid,
  SaveGame,
} from './SaveGame';
import type { SystemTiming } from './SystemScheduler';

const TWO_POW_32 = 0x1_0000_0000;

/** A save that does not match the current schema; `path` names the offending field. */
export class SaveFormatError extends Error {
  readonly path: string;

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = 'SaveFormatError';
    this.path = path;
  }
}

/**
 * Checks raw data (already migrated to the current schema) against the schema and the
 * model's invariants, and returns it typed. Nothing is fixed up silently: a save that does
 * not fit is refused, and the caller tries the older copies (ADR-0018).
 */
export function parseSaveGame(raw: unknown, materials: SoilMaterialTable): SaveGame {
  const save = record(raw, 'save');
  const config = record(save.config, 'config');
  const world = record(save.world, 'world');
  return {
    config: { seed: uint32(config.seed, 'config.seed') },
    time: parseTime(save.time),
    rng: parseRng(save.rng),
    systems: parseSystems(save.systems),
    world: {
      nest: parseNest(world.nest, materials),
      colony: parseColony(world.colony),
      food: parseFood(world.food),
    },
  };
}

function parseTime(raw: unknown): SavedTime {
  const time = record(raw, 'time');
  const tick = time.tick;
  if (!Number.isInteger(tick) || (tick as number) < 0) {
    throw new SaveFormatError('time.tick', 'must be a non-negative integer');
  }
  const phase = time.phase;
  if (!isGamePhase(phase)) {
    throw new SaveFormatError('time.phase', `unknown phase ${String(phase)}`);
  }
  const override = time.bioScaleOverride;
  if (override !== null && !(typeof override === 'number' && isValidBioScaleOverride(override))) {
    throw new SaveFormatError('time.bioScaleOverride', 'must be null or an allowed scale');
  }
  const world = time.worldScaleOverride;
  if (world !== null && !(typeof world === 'number' && isValidWorldScaleOverride(world))) {
    throw new SaveFormatError('time.worldScaleOverride', 'must be null or an allowed scale');
  }
  const wallMs = nonNegative(time.wallMs, 'time.wallMs');
  const worldMs = nonNegative(time.worldMs, 'time.worldMs');
  if (worldMs < wallMs) {
    throw new SaveFormatError('time.worldMs', 'must not be behind the wall time');
  }
  return {
    tick: tick as number,
    simMs: nonNegative(time.simMs, 'time.simMs'),
    bioMs: nonNegative(time.bioMs, 'time.bioMs'),
    wallMs,
    worldMs,
    phase,
    bioScaleOverride: override,
    worldScaleOverride: world,
  };
}

function parseRng(raw: unknown): Record<string, RngState> {
  const result: Record<string, RngState> = {};
  for (const [name, value] of Object.entries(record(raw, 'rng'))) {
    const path = `rng.${name}`;
    const state = record(value, path);
    const words = state.words;
    if (!Array.isArray(words) || words.length !== 4) {
      throw new SaveFormatError(`${path}.words`, 'must hold four words');
    }
    const [s0, s1, s2, s3] = words.map((word, i) => uint32(word, `${path}.words.${i}`));
    if (s0 === undefined || s1 === undefined || s2 === undefined || s3 === undefined) {
      throw new SaveFormatError(`${path}.words`, 'must hold four words');
    }
    if ((s0 | s1 | s2 | s3) === 0) {
      throw new SaveFormatError(`${path}.words`, 'must not be all zero');
    }
    result[name] = { seed: uint32(state.seed, `${path}.seed`), words: [s0, s1, s2, s3] };
  }
  return result;
}

function parseSystems(raw: unknown): Record<string, SystemTiming> {
  const result: Record<string, SystemTiming> = {};
  for (const [id, value] of Object.entries(record(raw, 'systems'))) {
    const timing = record(value, `systems.${id}`);
    result[id] = {
      simMs: nonNegative(timing.simMs, `systems.${id}.simMs`),
      bioMs: nonNegative(timing.bioMs, `systems.${id}.bioMs`),
    };
  }
  return result;
}

function parseNest(raw: unknown, materials: SoilMaterialTable): SavedVoxelGrid | null {
  if (raw === null) {
    return null;
  }
  const nest = record(raw, 'world.nest');
  const sx = positiveInteger(nest.sx, 'world.nest.sx');
  const sy = positiveInteger(nest.sy, 'world.nest.sy');
  const sz = positiveInteger(nest.sz, 'world.nest.sz');
  const voxelMm = nest.voxelMm;
  if (typeof voxelMm !== 'number' || !Number.isFinite(voxelMm) || voxelMm <= 0) {
    throw new SaveFormatError('world.nest.voxelMm', 'must be a positive number');
  }
  const outside = nest.outside;
  if (!Number.isInteger(outside) || outside === AIR || (outside as number) >= materials.count) {
    throw new SaveFormatError('world.nest.outside', 'must be a solid material id');
  }
  const cells = nest.materials;
  if (!(cells instanceof Uint8Array) || cells.length !== sx * sy * sz) {
    throw new SaveFormatError('world.nest.materials', `must be ${sx * sy * sz} bytes`);
  }
  for (let i = 0; i < cells.length; i++) {
    if ((cells[i] ?? 0) >= materials.count) {
      throw new SaveFormatError(`world.nest.materials.${i}`, 'unknown material id');
    }
  }
  return { sx, sy, sz, voxelMm, outside: outside as number, materials: cells };
}

function parseColony(raw: unknown): SavedColony | null {
  if (raw === null) {
    return null;
  }
  const colony = record(raw, 'world.colony');
  const nextAntId = positiveInteger(colony.nextAntId, 'world.colony.nextAntId');
  const list = colony.ants;
  if (!Array.isArray(list)) {
    throw new SaveFormatError('world.colony.ants', 'must be a list');
  }
  const ids = new Set<number>();
  let queens = 0;
  const ants = list.map((value: unknown, i): SavedAnt => {
    const path = `world.colony.ants.${i}`;
    const ant = record(value, path);
    const id = positiveInteger(ant.id, `${path}.id`);
    if (id >= nextAntId || ids.has(id)) {
      throw new SaveFormatError(`${path}.id`, 'must be unique and below nextAntId');
    }
    ids.add(id);
    const caste = ant.caste;
    if (!CASTES.includes(caste as Caste)) {
      throw new SaveFormatError(`${path}.caste`, `unknown caste ${String(caste)}`);
    }
    const name = ant.name;
    if (typeof name !== 'string' || !isAntName(name)) {
      throw new SaveFormatError(`${path}.name`, 'must be a usable name');
    }
    const bornAt = ant.bornAt;
    if (typeof bornAt !== 'number' || !Number.isFinite(bornAt)) {
      throw new SaveFormatError(`${path}.bornAt`, 'must be a finite number');
    }
    let chamber: number | null = null;
    if (caste === 'queen') {
      queens++;
      chamber = nonNegativeInteger(ant.chamber, `${path}.chamber`);
    } else if (ant.chamber !== null) {
      throw new SaveFormatError(`${path}.chamber`, 'only a queen has a chamber');
    }
    return { id, caste: caste as Caste, name, bornAt, chamber };
  });
  if (queens > 1) {
    throw new SaveFormatError('world.colony.ants', 'has more than one queen');
  }
  return { nextAntId, ants, stores: parseStores(colony.stores) };
}

function parseStores(raw: unknown): ResourceAmounts | null {
  if (raw === null) return null;
  const stores = record(raw, 'world.colony.stores');
  return {
    sugar: nonNegative(stores.sugar, 'world.colony.stores.sugar'),
    protein: nonNegative(stores.protein, 'world.colony.stores.protein'),
  };
}

function parseFood(raw: unknown): SavedFood | null {
  if (raw === null) return null;
  const food = record(raw, 'world.food');
  const lastSlot =
    food.lastSlot === null ? null : nonNegativeInteger(food.lastSlot, 'world.food.lastSlot');
  const list = food.items;
  if (!Array.isArray(list)) {
    throw new SaveFormatError('world.food.items', 'must be a list');
  }
  let previousId = -1;
  const items = list.map((value: unknown, i): FoodItemData => {
    const path = `world.food.items.${i}`;
    const item = record(value, path);
    const id = nonNegativeInteger(item.id, `${path}.id`);
    if (id <= previousId) {
      throw new SaveFormatError(`${path}.id`, 'must grow along the list');
    }
    previousId = id;
    if (!isFoodKind(item.kind)) {
      throw new SaveFormatError(`${path}.kind`, `unknown food ${String(item.kind)}`);
    }
    const scale = nonNegative(item.scale, `${path}.scale`);
    if (scale === 0) {
      throw new SaveFormatError(`${path}.scale`, 'must be positive');
    }
    const appearedAt = nonNegative(item.appearedAt, `${path}.appearedAt`);
    const freshUntil = nonNegative(item.freshUntil, `${path}.freshUntil`);
    const goneAt = nonNegative(item.goneAt, `${path}.goneAt`);
    if (!(appearedAt <= freshUntil && freshUntil <= goneAt)) {
      throw new SaveFormatError(`${path}.goneAt`, 'the times must be in order');
    }
    if (typeof item.spoiled !== 'boolean') {
      throw new SaveFormatError(`${path}.spoiled`, 'must be true or false');
    }
    return {
      id,
      kind: item.kind,
      scale,
      x: finite(item.x, `${path}.x`),
      z: finite(item.z, `${path}.z`),
      yaw: finite(item.yaw, `${path}.yaw`),
      appearedAt,
      freshUntil,
      goneAt,
      spoiled: item.spoiled,
      sugarMg: nonNegative(item.sugarMg, `${path}.sugarMg`),
      proteinMg: nonNegative(item.proteinMg, `${path}.proteinMg`),
    };
  });
  return { lastSlot, items };
}

function finite(raw: unknown, path: string): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new SaveFormatError(path, 'must be a finite number');
  }
  return raw;
}

function record(raw: unknown, path: string): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SaveFormatError(path, 'must be an object');
  }
  return raw as Record<string, unknown>;
}

function nonNegative(raw: unknown, path: string): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    throw new SaveFormatError(path, 'must be a finite, non-negative number');
  }
  return raw;
}

function nonNegativeInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0) {
    throw new SaveFormatError(path, 'must be a non-negative integer');
  }
  return raw as number;
}

function positiveInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) <= 0) {
    throw new SaveFormatError(path, 'must be a positive integer');
  }
  return raw as number;
}

function uint32(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0 || (raw as number) >= TWO_POW_32) {
    throw new SaveFormatError(path, 'must be a 32-bit unsigned integer');
  }
  return raw as number;
}
