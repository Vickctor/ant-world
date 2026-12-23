import {
  BROOD_STAGES,
  type Brood,
  type BroodStage,
  STAGE_EGG,
  STAGE_LARVA,
  STAGE_PUPA,
} from '@domain/colony/Brood';
import type { Colony } from '@domain/colony/Colony';
import { youngSoldiers } from '@domain/colony/soldierLarva';
import type { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { emptyLayingFactors, type QueenLaying } from '@domain/rules/QueenLaying';
import type { SoldierRearing } from '@domain/rules/SoldierRearing';
import type { SoldiersInfo } from '../broodInfo';
import type { BroodInfo } from '../SimulationPort';

/** The young's rules (M2-01), for the laying and the larvae's food; and the nest's room. */
export interface BroodParts {
  readonly laying: QueenLaying;
  readonly development: BroodDevelopment;
  readonly soldiers: SoldierRearing;
  /** How many ants and young the nest has room for (M2-07, NestRoom). */
  readonly room: { readonly room: number };
  /** The brood chambers (M2-02): their zone and depth below the ground (mm). */
  readonly chambers?: readonly { readonly zone: number; readonly depthMm: number }[];
}

interface Cohort {
  stage: BroodStage;
  count: number;
  progress: number;
  zone: number;
  soldier: boolean;
}

/**
 * The young, as the port answers them (M2-01, M2-02): the same cohort objects while the
 * brood's version stays, a little further on each time.
 */
export class BroodAnswers {
  readonly #parts: BroodParts | null;
  #version = -1;
  #cohorts: Cohort[] = [];

  constructor(parts: BroodParts | null) {
    this.#parts = parts;
  }

  /** `zoneMoisture`: a zone's soil moisture, or null without a garden. */
  info(colony: Colony, zoneMoisture: (zone: number) => number | null): BroodInfo {
    const { brood } = colony;
    const parts = this.#parts;
    return {
      version: brood.version,
      eggs: brood.count(STAGE_EGG),
      larvae: brood.count(STAGE_LARVA),
      pupae: brood.count(STAGE_PUPA),
      cohorts: this.#cohortsOf(brood),
      laying: { ...(parts?.laying.last ?? emptyLayingFactors()) },
      pace: colony.rearing.pace,
      soldiers: soldiersInfo(colony, parts?.soldiers ?? null),
      warmth: parts?.development.report.warmth ?? 1,
      fed: parts?.development.report.fed ?? 1,
      ants: colony.population.size,
      room: parts?.room.room ?? 0,
      nurses: brood.nurses,
      nursesWanted: brood.nursesWanted,
      care: brood.care,
      sites: {
        egg: brood.siteOf(STAGE_EGG),
        larva: brood.siteOf(STAGE_LARVA),
        pupa: brood.siteOf(STAGE_PUPA),
      },
      chambers: (parts?.chambers ?? []).map(({ zone, depthMm }) => ({
        zone,
        depthMm,
        moisture: zoneMoisture(zone),
      })),
    };
  }

  #cohortsOf(brood: Brood): Cohort[] {
    if (this.#version !== brood.version) {
      this.#version = brood.version;
      this.#cohorts = [];
      for (let k = 0; k < brood.size; k++) {
        this.#cohorts.push({
          stage: BROOD_STAGES[brood.stageAt(k)] ?? 'egg',
          count: brood.countAt(k),
          progress: brood.progressAt(k),
          zone: brood.zoneAt(k),
          soldier: brood.soldierAt(k),
        });
      }
      return this.#cohorts;
    }
    // The same cohorts, a little further on.
    for (let k = 0; k < this.#cohorts.length; k++) {
      const cohort = this.#cohorts[k];
      if (cohort) cohort.progress = brood.progressAt(k);
    }
    return this.#cohorts;
  }
}

function soldiersInfo(colony: Colony, rules: SoldierRearing | null): SoldiersInfo {
  const factors = rules?.factors(colony);
  return {
    direction: colony.rearing.soldiers,
    level: colony.projects.level('soldierRearing'),
    grown: colony.population.soldiers,
    raising: youngSoldiers(colony.brood),
    firstBioDays: rules?.firstDueBioDays(colony) ?? null,
    protein: factors?.protein ?? 1,
    care: factors?.care ?? 1,
  };
}
