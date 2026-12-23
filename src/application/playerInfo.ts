import { carriedKind } from '@domain/labor/AntAgents';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { PLAYER_FRAME_FLOATS, type PlayerEnd } from '@domain/player/PlayerAnt';
import type { FoodKind } from '@domain/world/FoodItem';
import { isFoodKind } from '@domain/world/FoodItem';

export type { PlayerEnd, SteerStep } from '@domain/player/PlayerAnt';

/** The ant the player is in (M9-02), as the view draws her and the HUD tells of her. */
export interface PlayerInfo {
  /** Null: the player is in none. */
  readonly antId: number | null;
  /** Why the last ride ended. */
  readonly ended: PlayerEnd | null;
  /** Her steps so far; 0 until she is walked. */
  readonly steps: number;
  readonly region: number;
  /** Her last two frames: position (mm), up, north; drawn between them as the loop goes. */
  readonly before: Float32Array;
  readonly now: Float32Array;
  /** The food she carries, or null: nothing, or none that is food. */
  readonly load: FoodKind | null;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** Answers what the player's ant does: one object, written over at every look (each frame). */
export class PlayerAnswer {
  readonly #labor: ColonyLabor;
  readonly #info: Mutable<PlayerInfo> = {
    antId: null,
    ended: null,
    steps: 0,
    region: 0,
    before: new Float32Array(PLAYER_FRAME_FLOATS),
    now: new Float32Array(PLAYER_FRAME_FLOATS),
    load: null,
  };

  constructor(labor: ColonyLabor) {
    this.#labor = labor;
  }

  info(): PlayerInfo {
    const info = this.#info;
    const { player, agents, moves } = this.#labor;
    info.antId = player.id;
    info.ended = player.ended;
    info.steps = player.steps;
    if (player.id === null) return info;
    info.before.set(player.before);
    info.now.set(player.now);
    const i = agents.indexOf(player.id);
    if (i < 0) return info;
    info.region = moves.region[i] ?? 0;
    const kind = carriedKind(agents.carryKind[i] ?? 0);
    info.load = kind && isFoodKind(kind) ? kind : null;
    return info;
  }
}

/** Null without a colony at work. */
export function playerAnswer(labor: ColonyLabor | null | undefined): PlayerAnswer | null {
  return labor ? new PlayerAnswer(labor) : null;
}
