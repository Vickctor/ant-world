import { TIME_BALANCE } from '@content/balance/time';
import type { GamePhase } from './GamePhase';

/** How fast biology runs and whether time passes while the game is closed. */
export interface TimePolicy {
  /** Biological milliseconds per simulated millisecond. */
  readonly bioScale: number;
  readonly offline: 'frozen' | 'simulated';
}

export const PHASE_TIME_POLICIES: Readonly<Record<GamePhase, TimePolicy>> = TIME_BALANCE.phases;
