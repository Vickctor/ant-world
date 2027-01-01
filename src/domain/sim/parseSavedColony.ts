import {
  BROOD_STAGES,
  type BroodCohortData,
  type BroodStage,
  MAX_BROOD_ZONES,
  NO_SITE,
  type SavedBrood,
} from '../colony/Brood';
import { RATION_LEVELS } from '../colony/Rationing';
import { isEscort, isLayingPace, isRearingDirection, type SavedRearing } from '../colony/Rearing';
import type { MaterialAmounts } from '../colony/Treasury';
import type { WasteAmounts } from '../colony/Waste';
import type { SavedGrowth } from '../growth/GrowthLevels';
import { MATERIAL_KINDS } from '../world/FoodItem';
import {
  parseAntName,
  parseCaste,
  parseCorpses,
  parseDeparted,
  parseHardship,
  parseLife,
  parseRecord,
} from './parseSavedLosses';
import { parseProjects } from './parseSavedProjects';
import type { SavedAnt, SavedColony, SavedStores } from './SaveGame';
import {
  finite,
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  positiveInteger,
  record,
  SaveFormatError,
  share,
} from './saveFields';

/**
 * The save's colony (M2-02b split): ants, stores, waste and brood; its hardship, dead and
 * remembered ants are `parseSavedLosses`' (M2-03).
 */
export function parseColony(raw: unknown): SavedColony | null {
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
  const ants = list.map((value: unknown, i): SavedAnt => {
    const ant = parseAnt(value, `world.colony.ants.${i}`);
    if (ant.id >= nextAntId || ids.has(ant.id)) {
      throw new SaveFormatError(`world.colony.ants.${i}.id`, 'must be unique and below nextAntId');
    }
    ids.add(ant.id);
    return ant;
  });
  if (ants.filter((ant) => ant.caste === 'queen').length > 1) {
    throw new SaveFormatError('world.colony.ants', 'has more than one queen');
  }
  return {
    nextAntId,
    ants,
    stores: parseStores(colony.stores),
    waste: parseWaste(colony.waste),
    brood: parseBrood(colony.brood),
    hardship: parseHardship(colony.hardship),
    corpses: parseCorpses(colony.corpses, nextAntId),
    departed: parseDeparted(colony.departed, nextAntId),
    record: parseRecord(colony.record),
    projects: parseProjects(colony.projects),
    treasury: parseTreasury(colony.treasury),
    rearing: parseRearing(colony.rearing),
    growth: parseGrowth(colony.growth),
    ration: oneOf(colony.ration, RATION_LEVELS, 'world.colony.ration'),
    quarantine: flag(colony.quarantine, 'world.colony.quarantine'),
    succession: parseSuccession(colony.succession),
    winterChoice:
      colony.winterChoice === null
        ? null
        : nonNegativeInteger(colony.winterChoice, 'world.colony.winterChoice'),
  };
}

function parseGrowth(raw: unknown): SavedGrowth {
  const path = 'world.colony.growth';
  const { level, settled } = record(raw, path);
  return {
    level: nonNegativeInteger(level, `${path}.level`),
    settled: nonNegativeInteger(settled, `${path}.settled`),
  };
}

function parseRearing(raw: unknown): SavedRearing {
  const path = 'world.colony.rearing';
  const { pace, soldiers, soldierCredit, queenFirst, escort } = record(raw, path);
  if (!isLayingPace(pace)) {
    throw new SaveFormatError('world.colony.rearing.pace', `unknown pace ${String(pace)}`);
  }
  if (!isRearingDirection(soldiers)) {
    throw new SaveFormatError(`${path}.soldiers`, `unknown direction ${String(soldiers)}`);
  }
  const credit = nonNegative(soldierCredit, `${path}.soldierCredit`);
  if (credit >= 1) throw new SaveFormatError(`${path}.soldierCredit`, 'must be below 1');
  if (typeof queenFirst !== 'boolean') {
    throw new SaveFormatError(`${path}.queenFirst`, 'must be true or false');
  }
  if (!isEscort(escort)) throw new SaveFormatError(`${path}.escort`, `bad size ${String(escort)}`);
  return { pace, soldiers, soldierCredit: credit, queenFirst, escort };
}

function parseTreasury(raw: unknown): MaterialAmounts {
  const treasury = record(raw, 'world.colony.treasury');
  const amounts = { resin: 0, needles: 0, violetSeed: 0, chitin: 0 };
  for (const kind of MATERIAL_KINDS) {
    amounts[kind] = nonNegative(treasury[kind], `world.colony.treasury.${kind}`);
  }
  return amounts;
}

function parseAnt(value: unknown, path: string): SavedAnt {
  const ant = record(value, path);
  const id = positiveInteger(ant.id, `${path}.id`);
  const caste = parseCaste(ant.caste, `${path}.caste`);
  const name = parseAntName(ant.name, `${path}.name`);
  const bornAt = finite(ant.bornAt, `${path}.bornAt`);
  const queen = caste === 'queen';
  if (!queen && ant.chamber !== null) {
    throw new SaveFormatError(`${path}.chamber`, 'only a queen has a chamber');
  }
  if (!queen && ant.condition !== null) {
    throw new SaveFormatError(`${path}.condition`, 'only a queen has a condition');
  }
  const soldier = flag(ant.soldier, `${path}.soldier`);
  if (queen && soldier) throw new SaveFormatError(`${path}.soldier`, 'a queen is no soldier');
  return {
    id,
    caste,
    name,
    bornAt,
    chamber: queen ? nonNegativeInteger(ant.chamber, `${path}.chamber`) : null,
    life: parseLife(ant.life, `${path}.life`),
    familiar: flag(ant.familiar, `${path}.familiar`),
    leaving: flag(ant.leaving, `${path}.leaving`),
    favourite: flag(ant.favourite, `${path}.favourite`),
    size: sizeOf(ant.size, `${path}.size`),
    soldier,
    condition: queen ? share(ant.condition, `${path}.condition`) : null,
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
      const soldier = flag(cohort.soldier, `${path}.soldier`);
      if (soldier && stage === 'egg') {
        throw new SaveFormatError(`${path}.soldier`, 'no egg is a soldier yet');
      }
      return {
        stage: stage as BroodStage,
        count: positiveInteger(cohort.count, `${path}.count`),
        progress,
        laidAt: finite(cohort.laidAt, `${path}.laidAt`),
        zone: broodZone(cohort.zone, `${path}.zone`),
        soldier,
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
    mouldMg: nonNegative(waste.mouldMg, 'world.colony.waste.mouldMg'),
    apartMg: nonNegative(waste.apartMg, 'world.colony.waste.apartMg'),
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

/** How much an ant carries (schema 23, M2-08): above 0 and below 4. */
function sizeOf(raw: unknown, path: string): number {
  const size = finite(raw, path);
  if (!(size > 0 && size < 4)) throw new SaveFormatError(path, 'must be above 0 and below 4');
  return size;
}

function parseSuccession(raw: unknown): SavedColony['succession'] {
  if (raw === null) return null;
  const path = 'world.colony.succession';
  const saved = record(raw, path);
  return {
    progress: share(saved.progress, `${path}.progress`),
    chamber: nonNegativeInteger(saved.chamber, `${path}.chamber`),
  };
}
