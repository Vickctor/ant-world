import { parseAmbushes } from '../ambush/parseSavedAmbushes';
import { parseBirds } from '../bird/parseSavedBirds';
import { parseRules } from '../colonyRules/parseSavedRules';
import type { RngState } from '../core/Rng';
import { DIFFICULTY_IDS } from '../difficulty/DifficultyPolicy';
import { parseRescue, parseSeal } from '../entrance/parseSavedSeal';
import { parseFlight } from '../flight/parseSavedFlight';
import { parseGuard } from '../guard/parseSavedGuard';
import { parseChronicle } from '../journal/parseSavedChronicle';
import { isCrewTable, isShareTable } from '../labor/WorkShares';
import { parseLadybirds } from '../ladybird/parseSavedLadybirds';
import { NEST_STARTS } from '../nest/NestStart';
import { parseDigging } from '../nest/parseSavedDigging';
import { parseShift } from '../notes/parseSavedShift';
import { parsePrey } from '../prey/parseSavedPrey';
import { parseProgress } from '../progress/parseSavedProgress';
import { AIR, type SoilMaterialTable } from '../soil/SoilMaterial';
import { parseHurt, parseSquads } from '../squad/parseSavedSquads';
import { parseTurns } from '../story/parseSavedStory';
import { isGamePhase } from '../time/GamePhase';
import { CALENDAR_MODES, type CalendarSetup } from '../time/SeasonClock';
import { isValidBioScaleOverride, isValidWorldScaleOverride } from '../time/TimeController';
import { parseTrails } from '../trail/parseSavedTrails';
import { parseWebs } from '../web/parseSavedWeb';
import { parseWilds } from '../wilds/parseSavedWilds';
import { parseWorks } from '../works/parseSavedWorks';
import { isMarkKind, type MarkData, type SavedMarks } from '../world/MarkRegistry';
import { parseGrounds } from '../world/parseGrounds';
import { parseRaise } from '../world/parseRaise';
import { parseSight } from '../world/parseSight';
import { parseChamberPlans, parseZones } from '../world/parseZones';
import { isColonyName } from './GameConfig';
import { parseColony } from './parseSavedColony';
import { parseLabor } from './parseSavedLabor';
import {
  parseAphids,
  parseDay,
  parseFood,
  parseMoisture,
  parseSeason,
  parseWeather,
} from './parseSavedWorld';
import type { SavedDirectives, SavedTime, SavedVoxelGrid, SaveGame } from './SaveGame';
import type { SystemTiming } from './SystemScheduler';
import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  positiveInteger,
  record,
  SaveFormatError,
  uint32,
} from './saveFields';
import { BASE_STEP_MS } from './timing';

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
    config: {
      seed: uint32(config.seed, 'config.seed'),
      difficulty: oneOf(config.difficulty, DIFFICULTY_IDS, 'config.difficulty'),
      colonyName: parseColonyName(config.colonyName),
      nest: oneOf(config.nest, NEST_STARTS, 'config.nest'),
      calendar: parseCalendarSetup(config.calendar),
    },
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
      grounds: parseGrounds(world.grounds ?? null),
      digging: parseDigging(world.digging),
      mound: parseRaise(world.mound ?? null),
      zones: parseZones(world.zones ?? null),
      chamberPlans: parseChamberPlans(world.chamberPlans ?? []),
      weather: parseWeather(world.weather),
      story: parseTurns(world.story ?? null),
      flight: parseFlight(world.flight ?? null),
      webs: parseWebs(world.webs ?? null),
      wilds: parseWilds(world.wilds ?? null),
      birds: parseBirds(world.birds ?? null),
      ambushes: parseAmbushes(world.ambushes ?? null),
      ladybirds: parseLadybirds(world.ladybirds ?? null),
      works: parseWorks(world.works ?? null),
      moisture: parseMoisture(world.moisture),
      day: parseDay(world.day),
      season: parseSeason(world.season),
      prey: parsePrey(world.prey ?? null),
      sight: parseSight(world.sight ?? null),
    },
    directives: parseDirectives(save.directives),
    chronicle: parseChronicle(save.chronicle),
    progress: parseProgress(save.progress),
  };
}

/** How the game's year passes (M4-01). */
function parseCalendarSetup(raw: unknown): CalendarSetup {
  const calendar = record(raw, 'config.calendar');
  return {
    mode: oneOf(calendar.mode, CALENDAR_MODES, 'config.calendar.mode'),
    originMs: finite(calendar.originMs, 'config.calendar.originMs'),
  };
}

function parseDirectives(raw: unknown): SavedDirectives | null {
  if (raw === null) return null;
  const directives = record(raw, 'directives');
  if (!isShareTable(directives.workShares)) {
    throw new SaveFormatError(
      'directives.workShares',
      'must give every share kind a whole number, not all 0',
    );
  }
  const { crew } = directives;
  if (crew !== null && !isCrewTable(crew)) {
    throw new SaveFormatError('directives.crew', 'must give every share kind a whole number');
  }
  return {
    workShares: { ...directives.workShares },
    crew: crew && { ...crew },
    shift: parseShift(directives.shift),
    alarm: directives.alarm === null ? null : finite(directives.alarm, 'directives.alarm'),
    seal: parseSeal(directives.seal),
    rescue: parseRescue(directives.rescue),
    rules: parseRules(directives.rules, 'directives.rules'),
    squads: parseSquads(directives.squads),
    hurt: parseHurt(directives.hurt),
    trails: parseTrails(directives.trails),
    guard: parseGuard(directives.guard),
    aphidEating: list(directives.aphidEating, 'directives.aphidEating').map((plant, k) =>
      nonNegativeInteger(plant, `directives.aphidEating[${k}]`),
    ),
  };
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
  return {
    tick: tick as number,
    simMs: nonNegative(time.simMs, 'time.simMs'),
    bioMs: nonNegative(time.bioMs, 'time.bioMs'),
    wallMs,
    worldMs,
    phase,
    bioScaleOverride: override,
    worldScaleOverride: world,
    pendingMs: parsePending(time.pendingMs),
  };
}

/** The loop's time not stepped yet (schema 13): less than a step. */
function parsePending(raw: unknown): number {
  const pendingMs = nonNegative(raw, 'time.pendingMs');
  if (pendingMs >= BASE_STEP_MS) {
    throw new SaveFormatError('time.pendingMs', `must be less than a step (${BASE_STEP_MS} ms)`);
  }
  return pendingMs;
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

function parseColonyName(raw: unknown): string {
  if (typeof raw !== 'string' || !isColonyName(raw)) {
    throw new SaveFormatError('config.colonyName', 'must be a usable name');
  }
  return raw;
}
