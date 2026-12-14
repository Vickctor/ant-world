import { POSE_STATE_FLOATS } from '../agents/Locomotion';
import type { SavedMoisture } from '../climate/Moisture';
import type { SavedMoistureField } from '../climate/MoistureField';
import { isWeatherKind, type SavedWeather, type WeatherKind } from '../climate/Weather';
import { CASTES, type Caste, isAntName } from '../colony/Ant';
import {
  BROOD_STAGES,
  type BroodCohortData,
  type BroodStage,
  MAX_BROOD_ZONES,
  NO_SITE,
  type SavedBrood,
} from '../colony/Brood';
import type { WasteAmounts } from '../colony/Waste';
import type { RngState } from '../core/Rng';
import { AGENT_STATES, isCarryKind, STEPS, TASKS } from '../labor/AntAgents';
import type { SavedAgent, SavedLabor } from '../labor/ColonyLabor';
import type { JobData } from '../labor/JobBoard';
import type { SavedTrips, TripRecord } from '../labor/TripStats';
import { isJobKind, JOB_KINDS, type JobKind } from '../labor/WorkKind';
import { isShareTable } from '../labor/WorkShares';
import { AIR, type SoilMaterialTable } from '../soil/SoilMaterial';
import { MINUTES_PER_DAY, type SavedDay } from '../time/DayCycle';
import { isGamePhase } from '../time/GamePhase';
import { isValidBioScaleOverride, isValidWorldScaleOverride } from '../time/TimeController';
import type { SavedAphids } from '../world/AphidColony';
import { type FoodItemData, isFoodKind } from '../world/FoodItem';
import { isMarkKind, type MarkData, type SavedMarks } from '../world/MarkRegistry';
import type {
  SavedAnt,
  SavedColony,
  SavedDirectives,
  SavedFood,
  SavedStores,
  SavedTime,
  SavedVoxelGrid,
  SaveGame,
} from './SaveGame';
import type { SystemTiming } from './SystemScheduler';

const TWO_POW_32 = 0x1_0000_0000;
/** Region ids fit the render snapshot's byte. */
const MAX_REGION = 255;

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
      labor: parseLabor(world.labor),
      aphids: parseAphids(world.aphids),
      marks: parseMarks(world.marks),
      weather: parseWeather(world.weather),
      moisture: parseMoisture(world.moisture),
      day: parseDay(world.day),
    },
    directives: parseDirectives(save.directives),
  };
}

function parseDirectives(raw: unknown): SavedDirectives | null {
  if (raw === null) return null;
  const directives = record(raw, 'directives');
  if (!isShareTable(directives.workShares)) {
    throw new SaveFormatError(
      'directives.workShares',
      'must give every work kind whole percent, together 100',
    );
  }
  return { workShares: { ...directives.workShares } };
}

function parseMarks(raw: unknown): SavedMarks | null {
  if (raw === null) return null;
  const saved = record(raw, 'world.marks');
  const nextId = positiveInteger(saved.nextId, 'world.marks.nextId');
  const marks = list(saved.marks, 'world.marks.marks').map((value, k): MarkData => {
    const path = `world.marks.marks.${k}`;
    const mark = record(value, path);
    const id = positiveInteger(mark.id, `${path}.id`);
    if (id >= nextId) throw new SaveFormatError(`${path}.id`, 'must be below nextId');
    if (!isMarkKind(mark.kind)) {
      throw new SaveFormatError(`${path}.kind`, `unknown mark ${String(mark.kind)}`);
    }
    const radiusMm = nonNegative(mark.radiusMm, `${path}.radiusMm`);
    if (radiusMm === 0) throw new SaveFormatError(`${path}.radiusMm`, 'must be positive');
    return {
      id,
      kind: mark.kind,
      x: finite(mark.x, `${path}.x`),
      z: finite(mark.z, `${path}.z`),
      radiusMm,
    };
  });
  if (new Set(marks.map((mark) => mark.id)).size !== marks.length) {
    throw new SaveFormatError('world.marks', 'one mark per id');
  }
  return { nextId, marks };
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
  return {
    nextAntId,
    ants,
    stores: parseStores(colony.stores),
    waste: parseWaste(colony.waste),
    brood: parseBrood(colony.brood),
  };
}

function parseBrood(raw: unknown): SavedBrood | null {
  if (raw === null) return null;
  const brood = record(raw, 'world.colony.brood');
  const cohorts: BroodCohortData[] = list(brood.cohorts, 'world.colony.brood.cohorts').map(
    (item, k) => {
      const path = `world.colony.brood.cohorts[${k}]`;
      const cohort = record(item, path);
      const stage = cohort.stage;
      if (!BROOD_STAGES.includes(stage as BroodStage)) {
        throw new SaveFormatError(`${path}.stage`, `unknown stage ${String(stage)}`);
      }
      const progress = nonNegative(cohort.progress, `${path}.progress`);
      if (progress > 1) throw new SaveFormatError(`${path}.progress`, 'must be at most 1');
      return {
        stage: stage as BroodStage,
        count: positiveInteger(cohort.count, `${path}.count`),
        progress,
        laidAt: finite(cohort.laidAt, `${path}.laidAt`),
        zone: broodZone(cohort.zone, `${path}.zone`),
      };
    },
  );
  const layCredit = nonNegative(brood.layCredit, 'world.colony.brood.layCredit');
  if (layCredit >= 1) throw new SaveFormatError('world.colony.brood.layCredit', 'must be below 1');
  const sites = record(brood.sites, 'world.colony.brood.sites');
  const site = (stage: BroodStage) => {
    const path = `world.colony.brood.sites.${stage}`;
    const value = sites[stage];
    return value === NO_SITE ? NO_SITE : broodZone(value, path);
  };
  return {
    cohorts,
    layCredit,
    sites: { egg: site('egg'), larva: site('larva'), pupa: site('pupa') },
  };
}

/** A chamber the young lie in (Zone.id, M2-02). */
function broodZone(raw: unknown, path: string): number {
  const zone = nonNegativeInteger(raw, path);
  if (zone >= MAX_BROOD_ZONES) throw new SaveFormatError(path, `must be below ${MAX_BROOD_ZONES}`);
  return zone;
}

function parseWaste(raw: unknown): WasteAmounts | null {
  if (raw === null) return null;
  const waste = record(raw, 'world.colony.waste');
  return {
    nestMg: nonNegative(waste.nestMg, 'world.colony.waste.nestMg'),
    middenMg: nonNegative(waste.middenMg, 'world.colony.waste.middenMg'),
  };
}

function parseStores(raw: unknown): SavedStores | null {
  if (raw === null) return null;
  const stores = record(raw, 'world.colony.stores');
  return {
    sugar: nonNegative(stores.sugar, 'world.colony.stores.sugar'),
    protein: nonNegative(stores.protein, 'world.colony.stores.protein'),
    water: stores.water === null ? null : nonNegative(stores.water, 'world.colony.stores.water'),
  };
}

function parseWeather(raw: unknown): SavedWeather | null {
  if (raw === null) return null;
  const weather = record(raw, 'world.weather');
  const slot =
    weather.slot === null ? null : nonNegativeInteger(weather.slot, 'world.weather.slot');
  if (!isWeatherKind(weather.kind)) {
    throw new SaveFormatError('world.weather.kind', `unknown weather ${String(weather.kind)}`);
  }
  if (weather.forced !== null && !isWeatherKind(weather.forced)) {
    throw new SaveFormatError('world.weather.forced', `unknown weather ${String(weather.forced)}`);
  }
  const history = list(weather.history, 'world.weather.history').map((kind, k): WeatherKind => {
    if (!isWeatherKind(kind)) {
      throw new SaveFormatError(`world.weather.history.${k}`, `unknown weather ${String(kind)}`);
    }
    return kind;
  });
  if (slot !== null && history.length > slot + 1) {
    throw new SaveFormatError('world.weather.history', 'reaches back before the first hour');
  }
  return {
    slot,
    kind: weather.kind,
    since: nonNegative(weather.since, 'world.weather.since'),
    history,
    forced: weather.forced,
  };
}

function parseMoisture(raw: unknown): SavedMoisture | null {
  if (raw === null) return null;
  const moisture = record(raw, 'world.moisture');
  const lastSlot =
    moisture.lastSlot === null ? null : finiteInteger(moisture.lastSlot, 'world.moisture.lastSlot');
  return {
    lastSlot,
    surface: parseMoistureField(moisture.surface, 'world.moisture.surface'),
    nest: parseMoistureField(moisture.nest, 'world.moisture.nest'),
  };
}

function parseDay(raw: unknown): SavedDay | null {
  if (raw === null) return null;
  const day = record(raw, 'world.day');
  if (typeof day.follow !== 'boolean') {
    throw new SaveFormatError('world.day.follow', 'must be true or false');
  }
  let overrideMin: number | null = null;
  if (day.overrideMin !== null) {
    overrideMin = finite(day.overrideMin, 'world.day.overrideMin');
    if (overrideMin < 0 || overrideMin >= MINUTES_PER_DAY) {
      throw new SaveFormatError('world.day.overrideMin', 'must be a minute of the day');
    }
  }
  return { follow: day.follow, overrideMin };
}

function parseMoistureField(raw: unknown, path: string): SavedMoistureField {
  const field = record(raw, path);
  const cols = positiveInteger(field.cols, `${path}.cols`);
  const rows = positiveInteger(field.rows, `${path}.rows`);
  const values = list(field.values, `${path}.values`).map((value, k) => {
    const v = finite(value, `${path}.values.${k}`);
    if (v < 0 || v > 1) throw new SaveFormatError(`${path}.values.${k}`, 'must be 0 … 1');
    return v;
  });
  if (values.length !== cols * rows) {
    throw new SaveFormatError(`${path}.values`, `must hold ${cols * rows} numbers`);
  }
  return { cols, rows, values };
}

function finiteInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw)) throw new SaveFormatError(path, 'must be a whole number');
  return raw as number;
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
      waterMg: nonNegative(item.waterMg, `${path}.waterMg`),
      takenMg: nonNegative(item.takenMg, `${path}.takenMg`),
    };
  });
  return { lastSlot, items };
}

function parseAphids(raw: unknown): SavedAphids[] | null {
  if (raw === null) return null;
  const colonies = list(raw, 'world.aphids').map((value, k): SavedAphids => {
    const path = `world.aphids[${k}]`;
    const colony = record(value, path);
    const count = nonNegative(colony.count, `${path}.count`);
    if (count === 0) throw new SaveFormatError(`${path}.count`, 'must be positive');
    if (typeof colony.known !== 'boolean') {
      throw new SaveFormatError(`${path}.known`, 'must be true or false');
    }
    return {
      plant: nonNegativeInteger(colony.plant, `${path}.plant`),
      count,
      honeydewMg: nonNegative(colony.honeydewMg, `${path}.honeydewMg`),
      known: colony.known,
      worldMs: colony.worldMs === null ? null : nonNegative(colony.worldMs, `${path}.worldMs`),
    };
  });
  if (new Set(colonies.map((colony) => colony.plant)).size !== colonies.length) {
    throw new SaveFormatError('world.aphids', 'one colony per plant');
  }
  return colonies;
}

function parseLabor(raw: unknown): SavedLabor | null {
  if (raw === null) return null;
  const labor = record(raw, 'world.labor');
  const nextJobId = positiveInteger(labor.nextJobId, 'world.labor.nextJobId');
  const jobs = list(labor.jobs, 'world.labor.jobs').map((rawJob, j): JobData => {
    const path = `world.labor.jobs[${j}]`;
    const job = record(rawJob, path);
    const id = positiveInteger(job.id, `${path}.id`);
    if (id >= nextJobId) throw new SaveFormatError(`${path}.id`, 'must be below nextJobId');
    if (!isJobKind(job.kind)) throw new SaveFormatError(`${path}.kind`, 'unknown job kind');
    return {
      id,
      kind: job.kind,
      target: nonNegativeInteger(job.target, `${path}.target`),
      slots: positiveInteger(job.slots, `${path}.slots`),
    };
  });
  if (new Set(jobs.map((job) => job.id)).size !== jobs.length) {
    throw new SaveFormatError('world.labor.jobs', 'job ids must be unique');
  }
  const trips = record(labor.trips, 'world.labor.trips');
  const savedTrips = {} as Record<JobKind, TripRecord>;
  for (const kind of JOB_KINDS) {
    const path = `world.labor.trips.${kind}`;
    const trip = record(trips[kind], path);
    savedTrips[kind] = {
      meanMs: nonNegative(trip.meanMs, `${path}.meanMs`),
      count: nonNegativeInteger(trip.count, `${path}.count`),
    };
  }
  const ants = list(labor.ants, 'world.labor.ants').map((rawAnt, a) =>
    parseAgent(rawAnt, `world.labor.ants[${a}]`),
  );
  if (new Set(ants.map((ant) => ant.id)).size !== ants.length) {
    throw new SaveFormatError('world.labor.ants', 'ant ids must be unique');
  }
  return { nextJobId, jobs, trips: savedTrips as SavedTrips, ants };
}

function parseAgent(raw: unknown, path: string): SavedAgent {
  const ant = record(raw, path);
  const pose = list(ant.pose, `${path}.pose`);
  if (pose.length !== POSE_STATE_FLOATS) {
    throw new SaveFormatError(`${path}.pose`, `must hold ${POSE_STATE_FLOATS} numbers`);
  }
  const goal = record(ant.goal, `${path}.goal`);
  const task = ant.task;
  if (!(TASKS as readonly unknown[]).includes(task)) {
    throw new SaveFormatError(`${path}.task`, 'unknown task');
  }
  const step = ant.step;
  if (!(STEPS as readonly unknown[]).includes(step)) {
    throw new SaveFormatError(`${path}.step`, 'unknown step');
  }
  const state = ant.state;
  if (!(AGENT_STATES as readonly unknown[]).includes(state)) {
    throw new SaveFormatError(`${path}.state`, 'unknown state');
  }
  const patrolLeft = nonNegativeInteger(ant.patrolLeft, `${path}.patrolLeft`);
  if (patrolLeft > 255) throw new SaveFormatError(`${path}.patrolLeft`, 'must be below 256');
  let load: SavedAgent['load'] = null;
  if (ant.load !== null) {
    const carried = record(ant.load, `${path}.load`);
    if (!isCarryKind(carried.kind)) {
      throw new SaveFormatError(`${path}.load.kind`, 'unknown load kind');
    }
    load = {
      kind: carried.kind,
      sugarMg: nonNegative(carried.sugarMg, `${path}.load.sugarMg`),
      proteinMg: nonNegative(carried.proteinMg, `${path}.load.proteinMg`),
      waterMg: nonNegative(carried.waterMg, `${path}.load.waterMg`),
      wasteMg: nonNegative(carried.wasteMg, `${path}.load.wasteMg`),
    };
  }
  return {
    id: positiveInteger(ant.id, `${path}.id`),
    region: regionId(ant.region, `${path}.region`),
    cell: nonNegativeInteger(ant.cell, `${path}.cell`),
    target: cellOrNone(ant.target, `${path}.target`),
    speed: nonNegative(ant.speed, `${path}.speed`),
    pose: pose.map((value, k) => finite(value, `${path}.pose[${k}]`)),
    goal: {
      region: regionId(goal.region, `${path}.goal.region`),
      cell: nonNegativeInteger(goal.cell, `${path}.goal.cell`),
      x: finite(goal.x, `${path}.goal.x`),
      z: finite(goal.z, `${path}.goal.z`),
      radiusMm: nonNegative(goal.radiusMm, `${path}.goal.radiusMm`),
      tieBreak: uint32(goal.tieBreak, `${path}.goal.tieBreak`),
    },
    task: task as SavedAgent['task'],
    step: step as SavedAgent['step'],
    state: state as SavedAgent['state'],
    timerMs: nonNegative(ant.timerMs, `${path}.timerMs`),
    job: ant.job === null ? null : positiveInteger(ant.job, `${path}.job`),
    item: ant.item === null ? null : nonNegativeInteger(ant.item, `${path}.item`),
    load,
    tripStartMs: nonNegative(ant.tripStartMs, `${path}.tripStartMs`),
    patrolLeft,
  };
}

/** A region: the garden, the nest, or a plant (M1-07); the game checks that it exists. */
function regionId(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0 || (raw as number) > MAX_REGION) {
    throw new SaveFormatError(path, 'must be a region');
  }
  return raw as number;
}

function cellOrNone(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < -1) {
    throw new SaveFormatError(path, 'must be a cell, or -1');
  }
  return raw as number;
}

function list(raw: unknown, path: string): unknown[] {
  if (!Array.isArray(raw)) throw new SaveFormatError(path, 'must be a list');
  return raw;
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
