import { readdirSync, readFileSync } from 'node:fs';
import { GameContainer } from '@app/GameContainer';
import type { ChainInfo } from '@application/queries/chainAnswers';
import { STARTING_BROOD } from '@content/balance/colony';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { SIGHT_BALANCE } from '@content/balance/sight';
import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { FOREST } from '@content/blueprints/forest';
import { CHAIN_BOOK } from '@content/missions/chainBook';
import { NO_FLIGHT } from '@domain/flight/NuptialFlight';
import { type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import { UPGRADE_IDS } from '@domain/projects/Upgrade';
import { SAVE_SCHEMA_VERSION } from '@domain/sim/SaveGame';
import { AIR } from '@domain/soil/SoilMaterial';
import { GardenSight } from '@domain/world/GardenSight';
import { V46_TO_V47 } from '@infrastructure/persistence/migrations/v46ToV47';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { outsideSplit } from '../support/shares';
import { MATERIALS } from '../support/soilFixtures';

/**
 * Golden saves (ADR-0018): one export file per schema version, written once with that
 * version's build and never regenerated. Every later build must still load them, through the
 * whole migration chain, with the facts below intact.
 */
interface Expected {
  readonly schemaVersion: number;
  readonly savedAt: number;
  readonly seed: number;
  /** From schema 14 (M2-03); older saves play in normal mode, their colony without a name. */
  readonly difficulty?: string;
  readonly colonyName?: string;
  /** How the nest began (schema 42, M3-04); every older save's was ready dug. */
  readonly nestStart?: string;
  /** How its year passes (schema 43, M4-01); every older save's is a garden year from its save. */
  readonly calendar?: { readonly mode: string; readonly originMs: number };
  /** The debug panel's date shift (schema 43); older saves with a garden day start with none. */
  readonly season?: { readonly shiftDays: number } | null;
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  readonly phase: string;
  readonly bioScaleOverride: number | null;
  /** From schema 4 (M1-05); older saves get their wall time and no accelerator. */
  readonly worldMs?: number;
  readonly worldScaleOverride?: number | null;
  /** From schema 13 (M2-02b); older saves have nothing pending. */
  readonly pendingMs?: number;
  readonly rngStreams: readonly string[];
  readonly nest: {
    readonly size: readonly number[];
    readonly voxelMm: number;
    readonly airCells: number;
  };
  /** From schema 2 (M1-02); older saves have none and get the starting colony. */
  readonly colony?: {
    readonly nextAntId: number;
    /** `condition` from schema 14 (M2-03); an older queen is her whole self. */
    readonly queen: {
      readonly id: number;
      readonly name: string;
      readonly chamber: number;
      readonly condition?: number;
    };
    /** Every ant's name, in order. */
    readonly names: readonly string[];
    /** From schema 3 (M1-04); older colonies get the starting reserve when they load. */
    /** `water` from schema 8 (M1-09); older stores load with it open (null). */
    readonly stores?: {
      readonly sugar: number;
      readonly protein: number;
      readonly water?: number | null;
    };
    /** From schema 9 (M1-10); older colonies load clean (null). */
    readonly waste?: { readonly nestMg: number; readonly middenMg: number };
    /**
     * From schema 11 (M2-01); older colonies load without young (null). Each cohort's chamber
     * and the stages' sites from schema 12 (M2-02).
     */
    readonly brood?: ExpectedBrood;
    /**
     * From schema 14 (M2-03): hunger and thirst behind the colony, its dead, the ants it
     * remembers, the ids of the ants the player knows, and every ant's life story in order.
     * An older colony has had no hardship and no dead, and its ants' stories start at loading.
     */
    readonly hardship?: Readonly<Record<string, number>>;
    readonly corpses?: readonly unknown[];
    readonly departed?: readonly unknown[];
    readonly favourites?: readonly number[];
    readonly familiar?: readonly number[];
    readonly lives?: readonly unknown[];
    /**
     * From schema 15 (M2-06): the most workers it had and how many hatched. An older colony's
     * record starts with the workers it has, none hatched.
     */
    readonly record?: { readonly peakWorkers: number; readonly hatched: number };
    /** From schema 53 (M5-05a): the rare materials in its treasury; older colonies have none. */
    readonly treasury?: {
      readonly resin: number;
      readonly needles: number;
      readonly violetSeed: number;
      /** From schema 54 (M5-05b). */
      readonly chitin?: number;
    };
    /** From schema 55 (M8-01a): the pace of laying; an older queen lays at the usual one. */
    /** The soldiers from schema 56 (M8-01b). */
    /** The queen's food and escort from schema 76 (M8-21). */
    readonly rearing?: {
      readonly pace: string;
      readonly soldiers?: string;
      readonly queenFirst?: boolean;
      readonly escort?: number;
    };
    /** From schema 71 (MJ-02): the growth levels. */
    readonly growth?: unknown;
    /** From schema 62 (M10-02). */
    readonly ration?: string;
    readonly winterChoice?: number | null;
    /** From schema 63 (M10-03). */
    readonly quarantine?: boolean;
    readonly soldierIds?: readonly number[];
  };
  /** From schema 4 (M1-05); older saves have none and get an empty garden. */
  readonly food?: {
    readonly lastSlot: number | null;
    readonly items: readonly {
      readonly id: number;
      readonly kind: string;
      readonly scale: number;
      readonly spoiled: boolean;
      /** From schema 5 (M1-06); older pieces are whole. */
      readonly takenMg?: number;
    }[];
  };
  /** From schema 5 (M1-06); older saves have none and their ants start idle. */
  readonly labor?: {
    readonly nextJobId: number;
    readonly jobs: readonly { id: number; kind: string; target: number; slots: number }[];
    readonly trips: unknown;
    readonly ants: readonly {
      id: number;
      task: string;
      step: string;
      job: number | null;
      item: number | null;
    }[];
  };
  /** From schema 6 (M1-07); older saves have none and get the plants' fresh colonies. */
  readonly aphids?: readonly {
    plant: number;
    count: number;
    honeydewMg: number;
    known: boolean;
    worldMs: number | null;
  }[];
  /**
   * From schema 7 (M1-08); older saves get the default split and no marks. Cleaning's share
   * from schema 9 (M1-10): an older split gives it 20% and the rest in proportion.
   */
  readonly directives?: {
    readonly workShares: Readonly<Record<string, number>>;
    readonly crew?: ShareTable;
    /** From schema 16 (M2-06b): a decision note's running shift; older saves run none. */
    readonly shift?: {
      readonly option: string;
      readonly sinceMs: number;
      readonly untilMs: number;
    };
    /** From schema 30 (MS-05) the player's rally, from 31 (MS-05b) the squads; older: none. */
    readonly squads?: readonly { readonly ants: readonly number[] }[];
    /** From schema 33 (MS-09): the ants hurt in a hunt. */
    readonly hurt?: unknown;
    /** From schema 34 (MS-11): until when the player's alarm lasts. */
    readonly alarm?: number | null;
    /** From schema 37 (MS-06): the player's pheromone trails. */
    readonly trails?: readonly object[];
    /** From schema 38 (MS-10): the guard posts and their guards. */
    readonly guard?: unknown;
    /** From schema 39 (MS-07): the nest entrance; its upgrade's flags from schema 40. */
    readonly seal?: object;
    /** From schema 40 (MS-07b): the rescue of the young. */
    readonly rescue?: unknown;
    /** From schema 69 (M10-11): the colony's rules. */
    readonly rules?: unknown;
    /** From schema 52 (M5-02h): whether the tenders may eat aphids. */
    readonly eatAphids?: boolean;
    readonly aphidEating?: readonly number[];
  };
  /** From schema 70 (MJ-01): the foraging grounds. */
  readonly grounds?: unknown;
  readonly marks?: {
    readonly nextId: number;
    readonly marks: readonly { id: number; kind: string; x: number; z: number; radiusMm: number }[];
  };
  /** From schema 8 (M1-09); older saves have none: the weather and the soil start afresh. */
  readonly weather?: {
    readonly slot: number | null;
    readonly kind: string;
    readonly since: number;
    readonly forced: string | null;
    readonly history: readonly string[];
    /** From schema 57 (M5-03a): the latest cloudburst. */
    readonly storm?: unknown;
  };
  /** From schema 57 (M5-03a): the storyteller's memory. */
  readonly story?: object | null;
  /** From schema 59 (M7-06): the web spider; an older garden has met none. */
  readonly webs?: object | null;
  /** From schema 60 (M7-07): the special areas; an older garden has found none. */
  readonly wilds?: readonly object[] | null;
  /** From schema 77 (MV-02): the birds' visits; an older garden reckoned with none. */
  readonly birds?: object | null;
  /** From schema 78 (MV-04): those that lie in wait and the ladybirds; none came before. */
  readonly ambushes?: object | null;
  readonly chamberPlans?: readonly object[];
  readonly ladybirds?: object | null;
  /** From schema 84 (M6): the winged ants and the flights; an older colony had none. */
  readonly flight?: object | null;
  /** From schema 73 (M8-03): the earthworks, the second entrance from 74; older ones built none. */
  readonly works?: object | null;
  /** From schema 32 (MS-08): the garden's insects; older gardens get theirs on loading. */
  /** From schema 36 (MS-04): what the colony has seen of the garden. */
  readonly sight?: unknown;
  readonly prey?: {
    readonly lastSlot: number;
    /** From schema 34 (MS-11); no spider had come before. */
    readonly spiderDay?: number | null;
    readonly items: readonly { readonly arrivesAt: number }[];
  };
  /** From schema 10 (M1-12); older saves have none: the ants follow the real time of day. */
  readonly day?: { readonly follow: boolean; readonly overrideMin: number | null };
  readonly moisture?: {
    readonly lastSlot: number | null;
    /** Columns and rows of each field, and the sum of its values. */
    readonly surface: readonly number[];
    readonly nest: readonly number[];
    readonly surfaceSum: number;
    readonly nestSum: number;
    readonly snowMm?: number;
  };
  /** From schema 15 (M2-06): the latest absence's summary; older games have none. */
  readonly chronicle?: {
    readonly lastAbsence: unknown;
    readonly entries?: unknown;
    readonly watch?: unknown;
  };
  readonly progress?: unknown;
  /**
   * From schema 23 (M2-08): the upgrade under way, a done one, the larvae's richness and one
   * bigger worker. An older colony has made none, and its ants are of the usual size.
   */
  readonly projects?: {
    readonly building: string;
    readonly larvaFeast: number;
    /** From schema 28 (M3-02b). */
    readonly aphidBarn?: number;
    /** From schema 48 (M5-04): the levels made, and the next level's progress, by upgrade. */
    readonly levels?: Readonly<Record<string, number>>;
    readonly progress?: Readonly<Record<string, number>>;
    readonly richness: number;
    readonly bigWorker: number;
    readonly size: number;
  };
}

interface ExpectedBrood {
  readonly cohorts: readonly { stage: string; count: number; progress: number; zone?: number }[];
  readonly layCredit: number;
  readonly sites?: Readonly<Record<string, number>>;
}

/**
 * The brood as the 11 → 12 migration turns it (M2-02): every cohort in the queen's chamber, no
 * stage's chamber chosen yet. Null before schema 11.
 */
function withPlaces(
  brood: ExpectedBrood | undefined,
  queen: { readonly chamber: number },
): ExpectedBrood | null {
  if (!brood) return null;
  // Before schema 56 (M8-01b) none of the young were soldiers.
  const cohorts = brood.cohorts.map((cohort) => ({ soldier: false, ...cohort }));
  if (brood.sites) return { ...brood, cohorts };
  return {
    ...brood,
    cohorts: cohorts.map((cohort) => ({ ...cohort, zone: queen.chamber })),
    sites: { egg: -1, larva: -1, pupa: -1 },
  };
}

/** A split from before M1-10 as the 8 → 9 migration turns it: cleaning 20%, the rest kept in proportion. */
function withClean(shares: Readonly<Record<string, number>>): Readonly<Record<string, number>> {
  if ('clean' in shares) return shares;
  const forage = shares.forage ?? 0;
  const tend = shares.tend ?? 0;
  const f = Math.floor((forage * 80) / (forage + tend));
  return { forage: f, tend: 80 - f, clean: 20 };
}

/** A split from before M2-07f as the 21 → 22 migration turns it: the whole colony's. */
function wholeColony(shares: Readonly<Record<string, number>>): Readonly<Record<string, number>> {
  // From schema 25 (M3-01) and 38 (MS-10): an older split digs and guards with 0%.
  if ('nurse' in shares) return { dig: 0, guard: 0, ...shares };
  const old = withClean(shares);
  return outsideSplit(old.forage ?? 0, old.tend ?? 0, old.clean ?? 0);
}

/** The counted crew; before schema 38 (MS-10) without guards. */
const withGuard = (crew: ShareTable): ShareTable => ({ ...crew, guard: crew.guard ?? 0 });

/** The latest absence's summary; before schema 17 (M2-07) it earned no stamps. */
function absenceOf(expected: Expected): unknown {
  const last = expected.chronicle?.lastAbsence;
  if (last === null || last === undefined || typeof last !== 'object') return null;
  const { departed, weatherHours } = last as { departed: object; weatherHours: object };
  // Before schema 17 without stamps; before schema 33 (MS-09) nobody died in a fight; before
  // schema 41 (M3-03) nothing was dug away; before schema 43 (M4-01) it never snowed;
  // before schema 57 (M5-03a) nobody drowned; before schema 60 (M7-07) none died in an area.
  return {
    stamps: [],
    dug: [],
    soilMm3: 0,
    rules: [],
    ...last,
    departed: {
      fight: 0,
      spider: 0,
      flood: 0,
      wild: 0,
      bird: 0,
      antlion: 0,
      toad: 0,
      lizard: 0,
      ...departed,
    },
    weatherHours: { snow: 0, ...weatherHours },
  };
}

/** The garden's insects (schema 32, MS-08). */
/**
 * From schema 47 (M7-02) the garden patch is the clearing of a 2 × 2 m forest: an older save's
 * surface cells, mound samples and walked squares are at the same places on the larger grids.
 * The move is the migration's own (tested on its own in `v46ToV47.test.ts`).
 */
function onForest(expected: Expected): Expected {
  if (expected.schemaVersion >= 47) return expected;
  const { world } = V46_TO_V47.migrate({
    world: {
      prey: expected.prey,
      sight: expected.sight,
      colony: { corpses: expected.colony?.corpses },
    },
  }) as { world: { prey: Expected['prey']; sight: unknown; colony: { corpses: unknown } } };
  return {
    ...expected,
    prey: world.prey,
    sight: world.sight,
    ...(expected.colony
      ? { colony: { ...expected.colony, corpses: world.colony.corpses as never } }
      : {}),
  };
}

function preyOf({ prey }: Expected): unknown {
  // Before schema 33 (MS-09) no ant had touched an insect.
  const whole = { vigour: 1, tiredMs: 0, harm: 0, strain: 0, hurts: 0, escapes: 0, bolting: false };
  if (!prey) return null;
  // Before schema 34 (MS-11) none caught an ant.
  const items = prey.items.map((item) => {
    const { arrivesAt } = item;
    return { ...whole, meals: 0, mealUntil: arrivesAt, hungryAt: arrivesAt, ...item };
  });
  return { spiderDay: null, ...prey, items };
}

/** The chronicle; before schema 19 (M2-07c) it had no story, days or counts. */
function chronicleOf(expected: Expected): unknown {
  const chronicle = expected.chronicle;
  if (chronicle && 'entries' in chronicle) {
    // Before schema 20 (M2-07d) the watch had not met the queen.
    const watch = { queenMark: null, queenWeak: false, ...(chronicle.watch as object) };
    // Before schema 21 (M2-07e) the gauges had not been read.
    return { gauges: [], ...chronicle, watch, lastAbsence: absenceOf(expected) };
  }
  return { ...EMPTY_STORY, lastAbsence: absenceOf(expected) };
}

const EMPTY_STORY = {
  gauges: [],
  entries: [],
  hidden: [],
  series: [],
  watch: {
    day: null,
    worldMs: null,
    hunger: false,
    thirst: false,
    peak: 0,
    hatched: 0,
    departed: 0,
    foods: 0,
    rainMs: 0,
    queenMark: null,
    queenWeak: false,
  },
};

/** The colony's progress; before schema 18 (M2-07b) it had made no observations. */
function progressOf(expected: Expected): unknown {
  const progress = expected.progress;
  if (progress === null || progress === undefined || typeof progress !== 'object') return null;
  // Before schema 35 (MS-22a) it had no missions.
  const missions = { slots: [], recent: [], done: 0, seen: 0, swappedAt: null, points: 0 };
  const observations = { slots: [], made: [], seen: 0, swapDay: null };
  // Before schema 80 (MV-06) no animal had been watched.
  const sightings = { made: [], seen: 0 };
  const all = { observations, sightings, missions, ...progress } as { missions: object };
  // Before schema 66 (M10-07) it had no great missions.
  return { year: null, ...all, missions: { chain: [], chainSeen: 0, ...all.missions } };
}

/** The sugar of the goals done: those before the last open one that are not open (M10-07). */
function paidSugar(chain: ChainInfo | undefined, before: readonly string[]): number {
  if (!chain) return 0;
  const open = new Set(chain.open.map(({ id }) => id));
  const last = CHAIN_BOOK.findLastIndex(({ id }) => open.has(id));
  const done = CHAIN_BOOK.slice(0, last + 1).filter(
    ({ id }) => !open.has(id) && !before.includes(id),
  );
  return done.reduce((sum, { reward }) => sum + ('sugar' in reward ? reward.sugar : 0), 0);
}

/** Every upgrade at 0 (M5-04). */
const NO_LEVELS = Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0]));

/**
 * The levels made: the save's own from schema 48; before, a made upgrade (progress 1) has its
 * first level.
 */
function levelsOf(projects: Expected['projects']): Record<string, number> {
  if (projects?.levels) return { ...projects.levels };
  return projects?.larvaFeast === 1 ? { larvaFeast: 1 } : {};
}

/** The next level's progress: the save's own from schema 48; before, a half-made one's. */
function progressesOf(projects: Expected['projects']): Record<string, number> {
  if (projects?.progress) return { ...projects.progress };
  const out: Record<string, number> = {};
  if (projects && projects.larvaFeast < 1) out.larvaFeast = projects.larvaFeast;
  if (projects?.aphidBarn !== undefined) out.aphidBarn = projects.aphidBarn;
  return out;
}

/**
 * The progress, but before schema 48 without the two upgrades its facts never noted (the queen's
 * care was a quarter made from the 23 save on).
 */
function progressBesides(
  progress: Readonly<Record<string, number>> | undefined,
  projects: Expected['projects'],
): Record<string, number> {
  const out = { ...progress };
  if (!projects?.progress) {
    out.queenCare = 0;
    out.strongRecruit = 0;
  }
  return out;
}

/** A life story; before schema 41 (M3-03) nobody counted pellets. */
const withPellets = (life: unknown): unknown => ({
  ...{ pellets: 0, chillMs: 0, led: 0 },
  ...(life as object),
});

/** An ant's life story before anything went into it (the 13 → 14 migration gives it). */
const NEW_LIFE = {
  loads: 0,
  milkings: 0,
  feedings: 0,
  cleanings: 0,
  pellets: 0,
  // Before schema 64 (M10-04) nobody had led a squad.
  led: 0,
  outsideMs: 0,
  // Before schema 45 (M4-02) the cold spared nobody.
  chillMs: 0,
  firstOutAt: null,
  firstLoadAt: null,
  firstMilkingAt: null,
};
const NO_HARDSHIP = {
  hungerDays: 0,
  thirstDays: 0,
  proteinDays: 0,
  hungerDeaths: 0,
  thirstDeaths: 0,
  broodMeals: 0,
  drowned: 0,
  chilled: 0,
};

function sum(values: readonly number[]): number {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

const DIR = new URL('./', import.meta.url);
const version = (name: string) => Number(/^v(\d+)\.hvsave$/.exec(name)?.[1]);
const files = readdirSync(DIR)
  .filter((name) => name.endsWith('.hvsave'))
  .sort((a, b) => version(a) - version(b));
const codec = new SaveCodec('test', MATERIALS);

describe('golden saves', () => {
  it('cover every schema version up to the current one', () => {
    const versions = files.map(version);
    expect(versions).toEqual(Array.from({ length: SAVE_SCHEMA_VERSION }, (_, i) => i + 1));
  });

  it.each(files)('%s still loads and keeps its facts', async (name) => {
    const expected: Expected = onForest(
      JSON.parse(readFileSync(new URL(name.replace('.hvsave', '.expected.json'), DIR), 'utf8')),
    );
    const decoded = await codec.fromFile(new Uint8Array(readFileSync(new URL(name, DIR))));
    const { game } = decoded;
    expect(decoded.schemaVersion).toBe(expected.schemaVersion);
    expect(decoded.savedAt).toBe(expected.savedAt);
    expect(game.config).toEqual({
      seed: expected.seed,
      difficulty: expected.difficulty ?? 'normal',
      colonyName: expected.colonyName ?? '',
      nest: expected.nestStart ?? 'ready',
      calendar: expected.calendar ?? { mode: 'garden', originMs: game.time.worldMs },
    });
    expect(game.time).toMatchObject({
      tick: expected.tick,
      simMs: expected.simMs,
      bioMs: expected.bioMs,
      phase: expected.phase,
      bioScaleOverride: expected.bioScaleOverride,
    });
    expect(game.time.worldMs).toBe(expected.worldMs ?? game.time.wallMs);
    expect(game.time.worldScaleOverride).toBe(expected.worldScaleOverride ?? null);
    expect(game.time.pendingMs).toBe(expected.pendingMs ?? 0);
    expect(Object.keys(game.rng).sort()).toEqual(expected.rngStreams);
    const nest = game.world.nest;
    expect(nest && [nest.sx, nest.sy, nest.sz]).toEqual(expected.nest.size);
    expect(nest?.voxelMm).toBe(expected.nest.voxelMm);
    expect(nest?.materials.filter((m) => m === AIR).length).toBe(expected.nest.airCells);
    const colony = game.world.colony;
    if (expected.colony) {
      expect(colony?.nextAntId).toBe(expected.colony.nextAntId);
      expect(colony?.ants.map((ant) => ant.name)).toEqual(expected.colony.names);
      expect(colony?.ants.find((ant) => ant.caste === 'queen')).toMatchObject(
        expected.colony.queen,
      );
      const stores = expected.colony.stores;
      expect(colony?.stores).toEqual(stores ? { water: null, ...stores } : null);
      // Before schema 63 (M10-03) none of it was mould, before 83 (M8-24) none lay apart.
      const waste = expected.colony.waste;
      expect(colony?.waste).toEqual(waste ? { mouldMg: 0, apartMg: 0, ...waste } : null);
      expect(colony?.treasury).toEqual(
        // Before schema 54 (M5-05b) there was no chitin.
        { resin: 0, needles: 0, violetSeed: 0, chitin: 0, ...expected.colony.treasury },
      );
      // Before schema 56 (M8-01b) no soldiers were raised.
      // Before schema 62 (M10-02) every colony ate its fill and picked no winter chamber.
      expect([colony?.ration, colony?.winterChoice]).toEqual(
        expected.colony
          ? [expected.colony.ration ?? 'full', expected.colony.winterChoice ?? null]
          : [],
      );
      // Before schema 63 (M10-03) no nest was quarantined.
      expect(colony?.quarantine).toEqual(
        expected.colony ? !!expected.colony.quarantine : undefined,
      );
      expect(colony?.rearing).toEqual({
        ...{ pace: 'usual', soldiers: 'workers', soldierCredit: 0 },
        // Before schema 76 (M8-21) nobody asked anything for the queen herself.
        ...{ queenFirst: false, escort: 0 },
        ...expected.colony.rearing,
      });
      // Before schema 71 (MJ-02) there were no growth levels: the colony keeps the size it had.
      const young = sum((colony?.brood?.cohorts ?? []).map((cohort) => cohort.count));
      expect(colony?.growth).toEqual(
        expected.colony.growth ?? { level: 0, settled: (colony?.ants.length ?? 0) + young },
      );
      expect(colony?.ants.filter((ant) => ant.soldier).map((ant) => ant.id)).toEqual(
        expected.colony.soldierIds ?? [],
      );
      expect(colony?.brood).toEqual(withPlaces(expected.colony.brood, expected.colony.queen));
      const queen = colony?.ants.find((ant) => ant.caste === 'queen');
      expect(queen?.condition).toBe(expected.colony.queen.condition ?? 1);
      // Before schema 39 (MS-07) no young drowned.
      expect(colony?.hardship).toEqual({ ...NO_HARDSHIP, ...expected.colony.hardship });
      expect(colony?.corpses).toEqual(expected.colony.corpses ?? []);
      // Before schema 20 (M2-07d) no memory was a favourite's.
      const remembered = (expected.colony.departed ?? []).map((ant) => ({
        favourite: false,
        ...(ant as object),
        life: withPellets((ant as { life: object }).life),
      }));
      expect(colony?.departed).toEqual(remembered);
      expect(colony?.ants.filter((ant) => ant.familiar).map((ant) => ant.id)).toEqual(
        expected.colony.familiar ?? [],
      );
      expect(colony?.ants.filter((ant) => ant.favourite).map((ant) => ant.id)).toEqual(
        expected.colony.favourites ?? [],
      );
      expect(colony?.ants.map((ant) => ant.life)).toEqual(
        expected.colony.lives?.map(withPellets) ?? colony?.ants.map(() => NEW_LIFE),
      );
      expect(colony?.ants.some((ant) => ant.leaving)).toBe(false);
      const projects = expected.projects;
      expect(colony?.projects.building ?? null).toBe(projects?.building ?? null);
      // Schema 48 (M5-04): a made upgrade keeps its first level, a half-made one its progress;
      // the 48 save has more levels of its own.
      expect(colony?.projects.levels).toEqual({ ...NO_LEVELS, ...levelsOf(projects) });
      expect(progressBesides(colony?.projects.progress, projects)).toEqual({
        ...NO_LEVELS,
        ...progressesOf(projects),
      });
      expect(colony?.projects.richness).toBe(projects?.richness ?? 0);
      for (const ant of colony?.ants ?? []) {
        const soldier = expected.colony.soldierIds?.includes(ant.id) ?? false;
        const size = soldier ? SOLDIER_BALANCE.carryGain : 1;
        expect(ant.size).toBe(ant.id === projects?.bigWorker ? projects.size : size);
      }
      const workers = colony?.ants.filter((ant) => ant.caste === 'worker').length ?? 0;
      expect(colony?.record).toEqual(
        expected.colony.record ?? { peakWorkers: workers, hatched: 0 },
      );
    } else {
      expect(colony).toBeNull();
    }
    const food = game.world.food;
    expect(
      food && {
        lastSlot: food.lastSlot,
        items: food.items.map(({ id, kind, scale, spoiled, takenMg }) => ({
          id,
          kind,
          scale,
          spoiled,
          takenMg,
        })),
      },
    ).toEqual(
      expected.food
        ? {
            ...expected.food,
            items: expected.food.items.map((item) => ({ ...item, takenMg: item.takenMg ?? 0 })),
          }
        : null,
    );
    const labor = game.world.labor;
    expect(
      labor && {
        nextJobId: labor.nextJobId,
        jobs: labor.jobs.map(({ id, kind, target, slots }) => ({ id, kind, target, slots })),
        trips: labor.trips,
        ants: labor.ants.map(({ id, task, step, job, item }) => ({ id, task, step, job, item })),
      },
    ).toEqual(
      expected.labor
        ? {
            ...expected.labor,
            // From schema 6 (M1-07), 9 (M1-10) and 25 (M3-01): nobody has tended aphids,
            // cleaned the nest or dug in an older save.
            trips: {
              tendAphids: { meanMs: 0, count: 0 },
              cleanNest: { meanMs: 0, count: 0 },
              dig: { meanMs: 0, count: 0 },
              // Before schema 72 (M8-02) nobody built in the garden.
              build: { meanMs: 0, count: 0 },
              ...(expected.labor.trips as object),
            },
          }
        : null,
    );
    // From schema 46 (M4-02b): the aphids' winter eggs, none before.
    // From schema 61 (M10-01): their eggs in the nest, none before.
    const withEggs = (colony: object) => ({ eggs: 0, stored: 0, ...colony });
    expect(game.world.aphids ?? null).toEqual(expected.aphids?.map(withEggs) ?? null);
    expect(game.directives).toEqual(
      expected.directives
        ? {
            workShares: wholeColony(expected.directives.workShares),
            // From schema 29 (MS-01b); older splits are counted out at the first step.
            crew: expected.directives.crew ? withGuard(expected.directives.crew) : null,
            shift: expected.directives.shift ?? null,
            // From schema 30 (MS-05), where it was one rally.
            // Before schema 33 (MS-09) no squad hunted and nobody was hurt.
            // Before schema 50 (M5-02g) a squad did not count the mg it carried.
            squads: (expected.directives.squads ?? []).map((squad) => ({
              ...{ prey: null, sent: squad.ants.length, attacking: false, waitedMs: 0 },
              ...{ carried: { sugarMg: 0, proteinMg: 0, waterMg: 0 }, leader: null },
              ...squad,
            })),
            hurt: expected.directives.hurt ?? [],
            alarm: expected.directives.alarm ?? null,
            // Before schema 37 (MS-06) there were no pheromone trails.
            // Before schema 72 (M8-02) none of them had a roof.
            trails: (expected.directives.trails ?? []).map((trail) => ({
              roof: null,
              ...trail,
            })),
            // Before schema 38 (MS-10) nobody stood guard.
            guard: expected.directives.guard ?? { posts: [], called: [] },
            // Before schema 39 (MS-07) the entrance was always open; before schema 40 (MS-07b)
            // the colony had not closed it by itself, nor had it been sealed in rain.
            seal: {
              ...{ phase: 'open', sinceMs: 0, fillFromMs: null },
              ...{ byColony: false, autoOff: false, heldOff: false, rainSealed: false },
              // Before schema 62 (M10-02) it was never closed for the winter.
              forWinter: false,
              ...expected.directives.seal,
            },
            // Before schema 40 (MS-07b) no young were rescued.
            rescue: expected.directives.rescue ?? null,
            // From schema 69 (M10-11): the colony's rules, none before.
            rules: expected.directives.rules ?? [],
            // Before schema 52 (M5-02h) the tenders ate no aphids.
            // Schema 65 (M10-05): the one choice became one per plant.
            aphidEating:
              expected.directives.aphidEating ?? (expected.directives.eatAphids ? [0, 1, 2] : []),
          }
        : null,
    );
    expect(game.world.marks).toEqual(expected.marks ?? null);
    // Before schema 70 (MJ-01) the foraging grounds are all rested, none chosen.
    const rested = expected.marks ? { chosen: null, tired: [] } : null;
    expect(game.world.grounds).toEqual(expected.grounds ?? rested);
    // Before schema 57 (M5-03a) no cloudburst came, and there was no storyteller.
    expect(game.world.weather ?? null).toEqual(
      expected.weather ? { storm: null, ...expected.weather } : null,
    );
    // Before schema 58 (M5-03b) no feast fell.
    // Before schema 63 (M10-03) no winter had an event.
    const noTurns = { feast: null, winter: null };
    expect(game.world.story).toEqual(expected.story ? { ...noTurns, ...expected.story } : null);
    const noWeb = expected.story ? { nextDay: null, nextId: 1, web: null } : null;
    expect(game.world.webs).toEqual(expected.webs ?? noWeb);
    expect(game.world.wilds).toEqual(expected.wilds ?? (expected.story ? [] : null));
    const noBirds = game.world.story ? { seenTo: null, visit: null, caught: 0 } : null;
    expect(game.world.birds).toEqual(expected.birds ?? noBirds);
    const garden = game.world.story !== null;
    const noAmbushes = garden ? { nextId: 1, seenTo: null, nextAt: {}, list: [] } : null;
    expect(game.world.ambushes).toEqual(expected.ambushes ?? noAmbushes);
    // Before schema 81 (M8-25b) every store chamber kept both foods.
    // …and before 82 (M8-23) kept its first purpose.
    const plans = (expected.chamberPlans ?? []).map((plan) => ({
      ...{ purpose: null, turning: null },
      ...plan,
    }));
    expect(game.world.chamberPlans).toEqual(plans);
    const noLadybirds = garden ? { slot: null, nextId: 1, guest: null } : null;
    expect(game.world.ladybirds).toEqual(expected.ladybirds ?? noLadybirds);
    // Before schema 84 (M6) it raised no winged ants, and missed no flight.
    const noFlight = game.world.colony
      ? { ...NO_FLIGHT, fromYear: (game.progress?.year?.year ?? 1) + 1 }
      : null;
    expect(game.world.flight).toEqual(expected.flight ?? noFlight);
    const unbuilt = { rampart: null, depots: [], robbedDay: null, secondEntrance: null };
    const works = expected.colony ? { ...unbuilt, ...expected.works } : null;
    expect(game.world.works).toEqual(works);
    expect(game.world.day ?? null).toEqual(expected.day ?? null);
    expect(game.world.season).toEqual(
      expected.season !== undefined ? expected.season : game.world.day ? { shiftDays: 0 } : null,
    );
    expect(game.world.prey).toEqual(preyOf(expected));
    // Before schema 36 (MS-04) what the colony saw was not kept.
    // Before schema 49 (M7-02c2) no region of the 20 m forest was explored.
    expect(game.world.sight).toEqual(expected.sight ? { far: '', ...expected.sight } : null);
    // The fog of war (M5-02b) reads the same data: what was walked stays explored, nothing lost.
    if (game.world.sight) {
      const sight = new GardenSight(FOREST.sizeMm / 2, SIGHT_BALANCE, game.world.sight);
      const walked = game.world.sight.walked;
      for (let k = 0; k < walked.length; k++) {
        expect(sight.explored(k)).toBe((walked[k] ?? 0) >= 1);
      }
    }
    expect(game.chronicle).toEqual(chronicleOf(expected));
    // The colony's stamps (schema 17, M2-07); before them none, the journal begins on loading.
    // Its observations (schema 18, M2-07b); before them none, the first are dealt on loading.
    expect(game.progress).toEqual(progressOf(expected));
    const moisture = game.world.moisture ?? null;
    if (expected.moisture) {
      expect(moisture?.lastSlot).toBe(expected.moisture.lastSlot);
      expect(moisture && [moisture.surface.cols, moisture.surface.rows]).toEqual(
        expected.moisture.surface,
      );
      expect(moisture && [moisture.nest.cols, moisture.nest.rows]).toEqual(expected.moisture.nest);
      expect(sum(moisture?.surface.values ?? [])).toBeCloseTo(expected.moisture.surfaceSum, 9);
      expect(sum(moisture?.nest.values ?? [])).toBeCloseTo(expected.moisture.nestSum, 9);
      // Snow on the ground from schema 44 on (M4-01b); none in an older garden.
      expect(moisture?.snowMm).toBeCloseTo(expected.moisture.snowMm ?? 0, 9);
    } else {
      expect(moisture).toBeNull();
    }

    // And the game starts from it and runs, a moment after it was saved (a longer absence would
    // be caught up from M2-05, and change what is checked here: tests/scenario/catchUp.test.ts).
    const clock = new FakeClock();
    clock.wall = expected.savedAt + 1_000;
    const frames = new ManualFrames(clock);
    const container = new GameContainer(
      {
        seed: 1,
        phase: 'founding',
        debug: false,
        resume: { game, copy: 0, problems: [], loadMs: 0 },
      },
      { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
    );
    container.start();
    frames.frames(30);
    expect(container.port.query({ type: 'Time' }).tick).toBeGreaterThan(expected.tick);
    // Its colony walks: the saved ants, or the starting colony for a save from before M1-02.
    expect(container.work.labor.agents.count).toBe(expected.colony?.names.length ?? 13);
    // …and it has food: the saved stores, or the starting reserve for a save from before M1-04.
    // (The young raise the colony's need, so a save with young shows a lower level: M2-01.)
    const sugar = container.port.query({ type: 'Needs' })?.sugar;
    const savedSugar = expected.colony?.stores?.sugar;
    if (savedSugar === undefined) {
      expect(sugar?.level).toBeGreaterThan(95);
    } else {
      // The great missions already met pay out on loading (M10-07).
      const before =
        (expected.progress as { missions?: { chain?: string[] } } | null)?.missions?.chain ?? [];
      const paid = paidSugar(container.port.query({ type: 'Missions' })?.chain, before);
      expect(Math.abs((sugar?.storeMg ?? 0) - paid - savedSugar)).toBeLessThan(savedSugar * 0.05);
    }
    // …and a garden: the saved food, or an empty one for a save from before M1-05.
    expect(container.port.query({ type: 'Food' })).not.toBeNull();
    // …and work: the saved trips go on, or the ants start idle for a save from before M1-06.
    const work = container.port.query({ type: 'Labor' });
    const hauling = expected.labor?.ants.filter((ant) => ant.task === 'haul').length ?? 0;
    // (At least: the whole colony's split (M2-07f) may send another to a known piece.)
    expect(work?.haulers).toBeGreaterThanOrEqual(hauling);
    // …and aphids: the saved colonies, or ones nobody knows of yet for a save from before M1-07.
    const aphids = container.port.query({ type: 'Aphids' });
    expect(aphids?.colonies.map((c) => c.known)).toEqual(
      expected.aphids?.map((c) => c.known) ?? [false],
    );
    const tending = expected.labor?.ants.filter((ant) => ant.task === 'tend').length ?? 0;
    // (At least: the split of schema 29 may want more of them than were on their way.)
    expect(work?.tenders).toBeGreaterThanOrEqual(tending);
    // …and cleaners: the saved ones on their way, or nobody for a save from before M1-10.
    const cleaning = expected.labor?.ants.filter((ant) => ant.task === 'clean').length ?? 0;
    expect(work?.cleaners).toBeGreaterThanOrEqual(cleaning);
    // …and directives: the saved split and marks, or the even split and none before M1-08.
    // The workers of the loaded colony, counted out by it.
    const ratio = expected.directives
      ? wholeColony(expected.directives.workShares)
      : DIRECTIVES_BALANCE.defaultShares;
    const grown =
      container.port.query({ type: 'Colony' })?.ants.filter((ant) => ant.caste === 'worker')
        .length ?? 0;
    const crew = expected.directives?.crew;
    expect(container.port.query({ type: 'Directives' })?.shares).toEqual(
      new WorkShares(ratio as ShareTable, crew ? withGuard(crew) : null).crewOf(grown),
    );
    expect(container.port.query({ type: 'Marks' })?.marks).toEqual(expected.marks?.marks ?? []);
    // …and weather and water: the saved ones, or a fresh start and the starting reserve before
    // M1-09 (the weather's first hour begins at the climate's first run, a second in).
    frames.frames(60);
    expect(container.port.query({ type: 'Weather' })).not.toBeNull();
    expect(container.port.query({ type: 'Moisture' })?.surface.length).toBe(100 * 100);
    // (A colony saved after a famine has little: schema 14's.)
    const water = container.port.query({ type: 'Needs' })?.water;
    const savedWater = expected.colony?.stores?.water ?? null;
    if (savedWater !== null && savedWater < 1) {
      expect(Math.abs((water?.storeMg ?? 0) - savedWater)).toBeLessThan(0.05);
    } else {
      expect(water?.level).toBeGreaterThan(50);
    }
    // …and its waste: the saved amounts, or a clean nest and an empty midden before M1-10.
    expect(container.port.query({ type: 'Waste' })?.middenMg).toBe(
      expected.colony?.waste?.middenMg ?? 0,
    );
    // …and its young: the saved cohorts, none before M2-01, or the starting colony's young
    // (M2-09) for a save from before M1-02.
    const cohorts = expected.colony ? (expected.colony.brood?.cohorts ?? []) : STARTING_BROOD;
    const young = (stage: string) =>
      cohorts.filter((c) => c.stage === stage).reduce((n, c) => n + c.count, 0);
    const brood = container.port.query({ type: 'Brood' });
    expect(brood && [brood.eggs, brood.larvae, brood.pupae]).toEqual([
      young('egg'),
      young('larva'),
      young('pupa'),
    ]);
    // …and its mode, its name, its dead and its memories: the saved ones, or normal mode, no
    // name and none before M2-03.
    expect(container.port.query({ type: 'Game' })).toEqual({
      seed: expected.seed,
      difficulty: expected.difficulty ?? 'normal',
      colonyName: expected.colonyName ?? '',
      nest: expected.nestStart ?? 'ready',
      calendar: expected.calendar ?? { mode: 'garden', originMs: game.time.worldMs },
    });
    const losses = container.port.query({ type: 'Losses' });
    expect(losses?.remembered).toBe(expected.colony?.departed?.length ?? 0);
    expect(losses?.bodies).toBeLessThanOrEqual(expected.colony?.corpses?.length ?? 0);
    expect(losses?.hunger.days ?? 0).toBeCloseTo(expected.colony?.hardship?.hungerDays ?? 0, 1);
    // …and its journal: the latest absence's summary, and the colony's record, or none and a
    // record that starts now before M2-06.
    expect(container.port.query({ type: 'Absence' })).toEqual(absenceOf(expected));
    const life = container.port.query({ type: 'ColonyLife' });
    expect(life?.hatched).toBe(expected.colony?.record?.hatched ?? 0);
    expect(life?.peakWorkers).toBeGreaterThanOrEqual(expected.colony?.record?.peakWorkers ?? 0);
    container.dispose();
  });
});
