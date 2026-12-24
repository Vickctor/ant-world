import { NO_SITE } from '../colony/Brood';
import {
  finite,
  flag,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import type { SavedRescue } from './BroodRescue';
import { type SavedSeal, SEAL_PHASES } from './EntranceSeal';

/** The save's nest entrance (schema 39, MS-07; the self-closing upgrade's flags schema 40). */
export function parseSeal(raw: unknown): SavedSeal {
  const path = 'directives.seal';
  const seal = record(raw, path);
  const phase = oneOf(seal.phase, SEAL_PHASES, `${path}.phase`);
  const sinceMs = finite(seal.sinceMs, `${path}.sinceMs`);
  const fill = seal.fillFromMs;
  const fillFromMs = fill === null ? null : finite(fill, `${path}.fillFromMs`);
  if (fillFromMs !== null && phase !== 'closing') {
    throw new SaveFormatError(`${path}.fillFromMs`, 'only while closing');
  }
  return {
    phase,
    sinceMs,
    fillFromMs,
    byColony: flag(seal.byColony, `${path}.byColony`),
    autoOff: flag(seal.autoOff, `${path}.autoOff`),
    heldOff: flag(seal.heldOff, `${path}.heldOff`),
    rainSealed: flag(seal.rainSealed, `${path}.rainSealed`),
    forWinter: flag(seal.forWinter, `${path}.forWinter`),
  };
}

/** The save's rescue of the young (schema 40, MS-07b), or null. */
export function parseRescue(raw: unknown): SavedRescue | null {
  if (raw === null) return null;
  const path = 'directives.rescue';
  const rescue = record(raw, path);
  const sites = record(rescue.sites, `${path}.sites`);
  const site = (stage: 'egg' | 'larva' | 'pupa') => {
    const value = sites[stage];
    return value === NO_SITE ? NO_SITE : nonNegativeInteger(value, `${path}.sites.${stage}`);
  };
  return {
    sinceMs: finite(rescue.sinceMs, `${path}.sinceMs`),
    to: nonNegativeInteger(rescue.to, `${path}.to`),
    sites: { egg: site('egg'), larva: site('larva'), pupa: site('pupa') },
    byColony: flag(rescue.byColony, `${path}.byColony`),
  };
}
