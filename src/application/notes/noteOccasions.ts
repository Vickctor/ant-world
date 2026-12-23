import type { WeatherKind } from '@domain/climate/Weather';
import type { NoteOccasion } from '@domain/notes/NoteOption';
import type { SimulationPort } from '../SimulationPort';

/** When the journal asks (content/balance/notes.ts), and the weather that keeps the ants in. */
export interface OccasionLimits {
  readonly rain: { readonly withinHours: number };
  readonly protein: {
    readonly below: number;
    readonly minLarvae: number;
    readonly larvaePerWorker: number;
    readonly recoverAt: number;
  };
  readonly waste: { readonly below: number; readonly recoverAt: number };
  readonly shelter: readonly WeatherKind[];
}

/** What the journal looks at, from the port's answers. */
export interface OccasionFacts {
  readonly raining: boolean;
  /** A cloudburst is coming or here (M5-03a): it has a card of its own. */
  readonly storm: boolean;
  /** The coming hours' weather, one per hour. */
  readonly forecast: readonly WeatherKind[];
  readonly protein: number;
  readonly cleanliness: number;
  readonly larvae: number;
  readonly workers: number;
}

/**
 * An occasion's state: it `holds` (the journal may ask), it is `over` (it may ask again when
 * it comes back), or neither: between the two levels, so a meter around one of them does not
 * ask again and again.
 */
export type OccasionState = 'holds' | 'between' | 'over';

/** The facts now; null without a colony or a garden. */
export function occasionFacts(port: SimulationPort): OccasionFacts | null {
  const weather = port.query({ type: 'Weather' });
  const needs = port.query({ type: 'Needs' });
  const brood = port.query({ type: 'Brood' });
  const colony = port.query({ type: 'Colony' });
  if (!weather || !needs || !brood || !colony) return null;
  let workers = 0;
  for (const ant of colony.ants) if (ant.caste === 'worker') workers++;
  return {
    raining: weather.sheltering,
    storm: Boolean(weather.storm),
    forecast: weather.forecast,
    protein: needs.protein.level,
    cleanliness: needs.cleanliness.level,
    larvae: brood.larvae,
    workers,
  };
}

/** Where `occasion` stands with `facts` (M2-06b, ADR-0039). */
export function occasionState(
  occasion: NoteOccasion,
  facts: OccasionFacts,
  limits: OccasionLimits,
): OccasionState {
  if (facts.workers === 0) return 'over';
  if (occasion === 'rain') return rainComing(facts, limits) ? 'holds' : 'over';
  if (occasion === 'protein') {
    const { below, minLarvae, larvaePerWorker, recoverAt } = limits.protein;
    if (facts.protein >= recoverAt || facts.larvae < minLarvae) return 'over';
    const many = facts.larvae >= Math.max(minLarvae, facts.workers * larvaePerWorker);
    return facts.protein < below && many ? 'holds' : 'between';
  }
  const { below, recoverAt } = limits.waste;
  if (facts.cleanliness >= recoverAt) return 'over';
  return facts.cleanliness < below ? 'holds' : 'between';
}

/** Rain within the coming hours, while it does not rain yet. */
function rainComing(facts: OccasionFacts, limits: OccasionLimits): boolean {
  if (facts.raining || facts.storm) return false;
  const hours = Math.min(limits.rain.withinHours, facts.forecast.length);
  for (let h = 0; h < hours; h++) {
    const kind = facts.forecast[h];
    if (kind !== undefined && limits.shelter.includes(kind)) return true;
  }
  return false;
}
