import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** The upgrades of schema 47, and the twenty the tree adds (M5-04), none of them begun. */
const OLD_UPGRADES = [
  'larvaFeast',
  'queenCare',
  'strongRecruit',
  'aphidColony',
  'aphidBarn',
  'sunChamber',
  'autoSeal',
] as const;
const NEW_UPGRADES = [
  'fullCrop',
  'routeKnowledge',
  'lastingTrail',
  'widerScouting',
  'cutting',
  'broodCarrying',
  'trophicEggs',
  'carefulNurses',
  'winterFat',
  'frequentMilking',
  'aphidGuard',
  'aphidEggs',
  'deepChamber',
  'wasteChamber',
  'humidChamber',
  'roomierChambers',
  'formicAcid',
  'alarmScent',
  'braveGuards',
  'legHold',
] as const;

/**
 * Schema 48 (M5-04, ADR-0094): the upgrades become a tree with levels. A made upgrade keeps its
 * first level; a half-made one goes on from where it was; the new ones are not begun. The
 * unspent upgrade points stay with the missions.
 */
export const V47_TO_V48: Migration = {
  from: 47,
  to: 48,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.world.colony)) return raw;
    const colony = raw.world.colony;
    if (!isObject(colony.projects)) return raw;
    const old = isObject(colony.projects.progress) ? colony.projects.progress : {};
    const levels: Raw = {};
    const progress: Raw = {};
    for (const id of OLD_UPGRADES) {
      const value = typeof old[id] === 'number' ? old[id] : 0;
      levels[id] = value >= 1 ? 1 : 0;
      progress[id] = value >= 1 ? 0 : value;
    }
    for (const id of NEW_UPGRADES) {
      levels[id] = 0;
      progress[id] = 0;
    }
    const projects = { ...colony.projects, levels, progress };
    return { ...raw, world: { ...raw.world, colony: { ...colony, projects } } };
  },
};
