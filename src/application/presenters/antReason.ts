import type { AntActivity, AntWork } from '@domain/agents/AntActivity';
import type { ReasonsInfo, WorkReason } from '../queries/reasonAnswers';

/** Why one ant does what it does (M10-12): a code, and what it names. */
export type AntReason =
  | WorkReason
  | {
      readonly code:
        | 'alarm'
        | 'sealed'
        | 'ruleHome'
        | 'noteHome'
        | 'weather'
        | 'midday'
        | 'cold'
        | 'night'
        | 'squad'
        | 'guard'
        | 'young'
        | 'free'
        | 'tend'
        | 'dig'
        | 'scout'
        | 'forage'
        | 'clean';
    };

const STAY_IN = {
  alarm: 'alarm',
  sealed: 'sealed',
  rule: 'ruleHome',
  note: 'noteHome',
  weather: 'weather',
  midday: 'midday',
  cold: 'cold',
} as const;

/** From what the ant does, the work it is assigned to, and why that work has its ants. */
export function antReason(
  activity: AntActivity | null,
  reasons: ReasonsInfo | null,
): AntReason | null {
  if (!activity || !reasons) return null;
  const { kind, work } = activity;
  if (kind === 'dozing') return { code: 'night' };
  if (kind === 'leaving') return null;
  if (work === 'squad' || work === 'guard') return { code: work };
  const idle = kind === 'resting' || kind === 'walking';
  if (idle && reasons.stayIn && work !== 'nurse') return { code: STAY_IN[reasons.stayIn] };
  if (work === null) return idle ? { code: 'free' } : null;
  return workReason(work, reasons.works[work]);
}

/** A work that is only the player's split says what the work is for. */
function workReason(work: Exclude<AntWork, 'squad' | 'guard'>, reason: WorkReason): AntReason {
  if (reason.code !== 'split') return reason;
  return { code: work === 'nurse' ? 'young' : work };
}

export function sameReason(a: AntReason | null, b: AntReason | null): boolean {
  if (!a || !b) return a === b;
  if (a.code !== b.code) return false;
  return a.code !== 'rule' || (b.code === 'rule' && a.when === b.when && a.count === b.count);
}
