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
import type { SavedAnt, SavedColony, SavedStores } from './SaveGame';
import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from './saveFields';

/** The save's colony (M2-02b split): ants, stores, waste and brood. */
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
