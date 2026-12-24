import { WEATHER_KINDS, type WeatherKind } from '../climate/Weather';
import { DEPARTURE_CAUSES, type DepartureCause } from '../colony/Departed';
import { RULE_ACTIONS, RULE_CONDITIONS } from '../colonyRules/ColonyRules';
import { STAMP_IDS } from '../progress/Stamp';
import {
  finite,
  flag,
  list,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  positiveInteger,
  record,
} from '../sim/saveFields';
import { CHAMBER_PURPOSES } from '../world/Zone';
import type { AbsenceLedger, AbsenceRecord, QueenFate } from './AbsenceRecord';
import type { SavedChronicle } from './Chronicle';
import { parseStory } from './parseSavedStory';

const QUEEN_FATES: readonly QueenFate[] = ['well', 'weakened', 'died', 'replaced'];

/**
 * The save's chronicle: the summary of the latest absence, if any (schema 15, M2-06), and the
 * colony's story and days (schema 19, M2-07c).
 */
export function parseChronicle(raw: unknown): SavedChronicle {
  const saved = record(raw, 'chronicle');
  const last = saved.lastAbsence;
  return {
    lastAbsence: last === null ? null : parseAbsence(last, 'chronicle.lastAbsence'),
    ...parseStory(saved),
  };
}

function parseAbsence(raw: unknown, path: string): AbsenceRecord {
  const a = record(raw, path);
  const at = (key: string) => `${path}.${key}`;
  const count = (key: string) => nonNegativeInteger(a[key], at(key));
  const amount = (key: string) => nonNegative(a[key], at(key));
  return {
    fromWall: finite(a.fromWall, at('fromWall')),
    toWall: finite(a.toWall, at('toWall')),
    restedMs: amount('restedMs'),
    weatherHours: counts(a.weatherHours, WEATHER_KINDS, at('weatherHours')) as Record<
      WeatherKind,
      number
    >,
    foodAppeared: count('foodAppeared'),
    foodUsed: count('foodUsed'),
    sugarMg: amount('sugarMg'),
    proteinMg: amount('proteinMg'),
    waterMg: amount('waterMg'),
    honeydewMg: amount('honeydewMg'),
    aphidsFound: count('aphidsFound'),
    hatched: count('hatched'),
    departed: counts(a.departed, DEPARTURE_CAUSES, at('departed')) as Record<
      DepartureCause,
      number
    >,
    familiar: list(a.familiar, at('familiar')).map((id, k) =>
      positiveInteger(id, at(`familiar.${k}`)),
    ),
    queen: oneOf(a.queen, QUEEN_FATES, at('queen')),
    ended: flag(a.ended, at('ended')),
    carriedOutMg: amount('carriedOutMg'),
    bodiesCarried: count('bodiesCarried'),
    dug: list(a.dug, at('dug')).map((purpose, k) =>
      purpose === null ? null : oneOf(purpose, CHAMBER_PURPOSES, at(`dug.${k}`)),
    ),
    soilMm3: amount('soilMm3'),
    stamps: list(a.stamps, at('stamps')).map((id, k) => oneOf(id, STAMP_IDS, at(`stamps.${k}`))),
    rules: list(a.rules, at('rules')).map((raw, k) => {
      const rule = record(raw, at(`rules.${k}`));
      return {
        when: oneOf(rule.when, RULE_CONDITIONS, at(`rules.${k}.when`)),
        act: oneOf(rule.act, RULE_ACTIONS, at(`rules.${k}.act`)),
      };
    }),
    before: parseLedger(a.before, at('before')),
    after: parseLedger(a.after, at('after')),
    seen: flag(a.seen, at('seen')),
  };
}

function counts(raw: unknown, keys: readonly string[], path: string): Record<string, number> {
  const saved = record(raw, path);
  const result: Record<string, number> = {};
  for (const key of keys) result[key] = nonNegativeInteger(saved[key], `${path}.${key}`);
  return result;
}

function parseLedger(raw: unknown, path: string): AbsenceLedger {
  const l = record(raw, path);
  const at = (key: string) => `${path}.${key}`;
  const count = (key: string) => nonNegativeInteger(l[key], at(key));
  const amount = (key: string) => nonNegative(l[key], at(key));
  const condition = l.queenCondition;
  return {
    workers: count('workers'),
    eggs: count('eggs'),
    larvae: count('larvae'),
    pupae: count('pupae'),
    sugar: amount('sugar'),
    protein: amount('protein'),
    water: amount('water'),
    aphids: count('aphids'),
    nestWasteMg: amount('nestWasteMg'),
    bodiesInNest: count('bodiesInNest'),
    queenCondition: condition === null ? null : nonNegative(condition, at('queenCondition')),
  };
}
