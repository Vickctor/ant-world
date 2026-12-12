import type { GamePhase } from '../time/GamePhase';

/**
 * Every player action is serializable data. Controllers queue commands, and the
 * CommandProcessor validates and applies them at the next tick boundary, so commands can
 * be logged, replayed and tested. Game commands (DropFood, RefillWater…) join from M1.
 */
export type Command =
  /** Debug time accelerator: overrides the phase's biological scale; `null` removes it. */
  | { readonly type: 'DebugSetBioScale'; readonly scale: number | null }
  /** Debug: jumps to another game phase. */
  | { readonly type: 'DebugSetPhase'; readonly phase: GamePhase };

export type CommandType = Command['type'];

export type CommandOf<K extends CommandType> = Extract<Command, { readonly type: K }>;

export const REJECTION_CODES = ['unknown-command', 'invalid-value', 'no-change'] as const;

/** Why a command was rejected; the UI maps each code to a message. */
export type RejectionCode = (typeof REJECTION_CODES)[number];
