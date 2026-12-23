import { carriedKind } from '@domain/labor/AntAgents';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { nearestStore, zoneFloorPoint } from '@domain/player/nestPlaces';
import {
  PLAYER_FRAME_FLOATS,
  type PlayerDeed,
  type PlayerEnd,
  type PlayerFought,
  type PlayerScent,
} from '@domain/player/PlayerAnt';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { SimState } from '@domain/sim/SimState';
import type { FoodKind } from '@domain/world/FoodItem';
import { isFoodKind } from '@domain/world/FoodItem';
import { REGION_NEST } from '@domain/world/Region';

export type {
  PlayerDeed,
  PlayerEnd,
  PlayerFought,
  PlayerScent,
  SteerStep,
} from '@domain/player/PlayerAnt';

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
  /** What her key would do where she stands (M9-04); what she is doing, and its share done. */
  readonly offer: PlayerDeed;
  readonly doing: PlayerDeed;
  readonly done: number;
  /** The aphids by her have no honeydew now. */
  readonly dry: boolean;
  /** The insect before her or in her grip (M9-06); how her last fight went. */
  readonly foe: PlayerFoe | null;
  readonly fought: PlayerFought;
  /** The scent she could lay or lays on her way home (M9-05), and where: x, z, x, z … (mm). */
  readonly trail: PlayerScent;
  readonly dripped: readonly number[];
  /** In the nest with a load: the nearest store chamber, in the nest's own mm. */
  readonly store: readonly [number, number, number] | null;
}

/** The insect the player's ant faces (M9-06). */
export interface PlayerFoe {
  readonly kind: PreyKind;
  /** What she and the squads with her count for, in ants of the usual size. */
  readonly ants: number;
  /** She holds it. */
  readonly held: boolean;
  /** Its strength still, 1 … 0. */
  readonly vigour: number;
}

export type SmellKind = 'food' | 'trail' | 'nest' | 'queen' | 'danger';

/** One thing the player's ant smells (M9-04). */
export interface SmellInfo {
  readonly kind: SmellKind;
  readonly x: number;
  /** Null: on the ground. */
  readonly y: number | null;
  readonly z: number;
  /** 0 … 1: how near it is. */
  readonly strength: number;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** The nest she walks in, for the way to its stores. */
export type PlayerWorld = Pick<SimState, 'nest' | 'zones' | 'prey'>;

/** Answers what the player's ant does: one object, written over at every look (each frame). */
export class PlayerAnswer {
  readonly #labor: ColonyLabor;
  readonly #world: PlayerWorld;
  readonly #foeInfo: Mutable<PlayerFoe> = { kind: 'beetle', ants: 1, held: false, vigour: 1 };
  readonly #info: Mutable<PlayerInfo> = {
    antId: null,
    ended: null,
    steps: 0,
    region: 0,
    before: new Float32Array(PLAYER_FRAME_FLOATS),
    now: new Float32Array(PLAYER_FRAME_FLOATS),
    load: null,
    offer: 'none',
    doing: 'none',
    done: 0,
    dry: false,
    foe: null,
    fought: 'none',
    trail: 'none',
    dripped: [],
    store: null,
  };

  constructor(labor: ColonyLabor, world: PlayerWorld) {
    this.#labor = labor;
    this.#world = world;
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
    info.offer = player.offer;
    info.doing = player.doing;
    info.dry = player.dry;
    info.foe = this.#foe();
    info.fought = player.fought;
    info.trail = player.trail;
    info.dripped = player.dripped;
    info.done = player.deedMs > 0 ? 1 - player.leftMs / player.deedMs : 0;
    const homeward = info.region === REGION_NEST && agents.carriedMg(i) > 0;
    info.store = homeward ? this.#store(player.now) : null;
    return info;
  }

  #foe(): PlayerFoe | null {
    const { foe, gripping, allied } = this.#labor.player;
    const prey = foe >= 0 ? this.#world.prey?.byId(foe) : null;
    if (!prey) return null;
    const info = this.#foeInfo;
    info.kind = prey.kind;
    info.ants = allied + 1;
    info.held = gripping;
    info.vigour = prey.vigour;
    return info;
  }

  #store(at: Float32Array): PlayerInfo['store'] {
    const { nest, zones } = this.#world;
    if (!nest || !zones) return null;
    const zone = nearestStore(zones.list, nest.voxelMm, at[0] ?? 0, at[1] ?? 0);
    return zone && zoneFloorPoint(zone, nest);
  }
}

/** What the port answers of the player's ant. */
export interface PlayerAnswers {
  info(): PlayerInfo;
  smells(): readonly SmellInfo[];
}
