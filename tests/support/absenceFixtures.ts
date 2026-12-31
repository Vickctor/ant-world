import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';

const LEDGER = {
  workers: 12,
  eggs: 3,
  larvae: 2,
  pupae: 1,
  sugar: 80,
  protein: 60.5,
  water: 90,
  aphids: 13,
  nestWasteMg: 0.4,
  bodiesInNest: 0,
  queenCondition: 1,
};

/** A summary of eight hours away. */
export function absence(changes: Partial<AbsenceRecord> = {}): AbsenceRecord {
  return {
    fromWall: 1_800_000_000_000,
    toWall: 1_800_028_800_000,
    restedMs: 0,
    weatherHours: { clear: 6, overcast: 0, rain: 2, drought: 0, heat: 0, snow: 0 },
    foodAppeared: 4,
    foodUsed: 3,
    sugarMg: 20.5,
    proteinMg: 3,
    waterMg: 1,
    honeydewMg: 0.5,
    aphidsFound: 1,
    hatched: 2,
    departed: {
      age: 1,
      hunger: 0,
      thirst: 0,
      fight: 0,
      spider: 0,
      flood: 0,
      wild: 0,
      bird: 0,
      antlion: 0,
      farewell: 0,
    },
    familiar: [7],
    queen: 'well',
    ended: false,
    carriedOutMg: 12,
    bodiesCarried: 1,
    dug: [],
    soilMm3: 0,
    stamps: ['firstWorker'],
    before: LEDGER,
    after: { ...LEDGER, workers: 13, queenCondition: null },
    rules: [],
    seen: false,
    ...changes,
  };
}
