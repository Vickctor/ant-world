import { mg } from '../core/units';
import {
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
  CARRY_WATER,
  carriedFood,
  carryCode,
} from '../labor/AntAgents';
import { aphidNews, foodNews } from '../labor/brain/news';
import type { ColonyLabor } from '../labor/ColonyLabor';
import { depositRest } from '../labor/carriedRest';
import type { DemandPlanner } from '../labor/DemandPlanner';
import type { WorldOps } from '../labor/WorldOps';
import type { NavGraph } from '../nav/NavGraph';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { type FoodItem, type FoodLoad, isMaterialKind } from '../world/FoodItem';
import { REGION_NEST, REGION_PLANT } from '../world/Region';
import { keepsStores, type Zone, zoneAt } from '../world/Zone';
import type { PlayerAnt, PlayerDeed } from './PlayerAnt';
import { facesFoe } from './PlayerFight';

/** The numbers of the player's work (content/balance/player.ts): quicker than the others'. */
export interface PlayerWorkBalance {
  readonly biteMs: number;
  readonly drinkMs: number;
  readonly unloadMs: number;
  /** A round of drumming the aphids. */
  readonly milkMs: number;
  /** She reaches this far (mm): to a piece's edge, to the aphids. */
  readonly reachMm: number;
}

export interface PlayerWorkParts {
  readonly balance: PlayerWorkBalance;
  readonly planner: DemandPlanner;
  readonly ops: WorldOps;
  /** The garden's plants by their index, with the cells beside their aphids. */
  readonly plants: readonly (Pick<NavGraph, 'anchor'> & {
    readonly aphidCells: readonly number[];
  })[];
  /** The nest's chambers, the same list as they are dug. */
  readonly zones: readonly Zone[];
  readonly voxelMm: number;
}

/** What she could do where she stands. */
interface Offer {
  deed: PlayerDeed;
  /** The piece of food, or the plant. */
  target: number;
}

/** Less honeydew than this (mg) is none. */
const LEAST_MG = 0.005;
/** A crop fuller than this has room for nothing worth a round. */
const FULL_SHARE = 0.99;

/**
 * What the player's ant does at her keys (M9-04, ADR-0124): a bite or a crop full of food, the
 * aphids' honeydew, and putting it all away in a store chamber. She brings home as much as any
 * worker, through the same `WorldOps`; and what she found, the colony learns when she is home.
 * Allocates nothing while she only walks.
 */
export class PlayerWork implements SimSystem {
  readonly id = 'playerWork';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: PlayerWorkParts;
  readonly #offer: Offer = { deed: 'none', target: -1 };
  readonly #anchor = new Float32Array(6);
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
  /** Where her load is from: the piece of food, the plant; −1: neither. */
  #item = -1;
  #plant = -1;
  /** The ant they are of. */
  #id = -1;

  constructor(parts: PlayerWorkParts) {
    this.#parts = parts;
  }

  update({ state, events, dtSim, bioMs }: SystemContext): void {
    const { labor } = state;
    const player = labor?.player;
    if (!labor || !player || player.id === null || !player.held) return;
    if (player.id !== this.#id) this.#begin(player.id);
    const i = labor.agents.indexOf(player.id);
    if (i < 0) return;
    const offer = this.#look(state, labor, player, i);
    player.offer = offer.deed;
    player.dry = offer.deed === 'milk' && this.#dry(state, offer.target);
    if (!this.#busy(player, offer)) return;
    player.leftMs -= dtSim;
    if (player.leftMs > 0) return;
    const again = this.#finish(state, labor, i, { events, bioMs });
    if (again) player.leftMs = player.deedMs;
    else player.drop();
  }

  #dry({ aphids }: SimState, plant: number): boolean {
    return (aphids?.byPlant(plant)?.honeydewMg ?? 0) < LEAST_MG;
  }

  #begin(id: number): void {
    this.#id = id;
    this.#item = -1;
    this.#plant = -1;
  }

  /** Whether she is at work after this step: she begins on the key, and walking off ends it. */
  #busy(player: PlayerAnt, { deed, target }: Offer): boolean {
    const asked = player.asked;
    player.asked = false;
    if (player.ahead !== 0 || player.side !== 0 || deed === 'none') {
      player.drop();
      return false;
    }
    if (player.doing !== 'none') {
      if (player.doing === deed) return true;
      player.drop();
    }
    if (!asked) return false;
    if (deed === 'bite' || deed === 'drink') this.#item = target;
    player.start(deed, this.#timeOf(deed));
    return true;
  }

  #timeOf(deed: PlayerDeed): number {
    const { biteMs, drinkMs, milkMs, unloadMs } = this.#parts.balance;
    if (deed === 'bite') return biteMs;
    if (deed === 'drink') return drinkMs;
    return deed === 'milk' ? milkMs : unloadMs;
  }

  #look(state: SimState, labor: ColonyLabor, player: PlayerAnt, i: number): Offer {
    const offer = this.#offer;
    const region = labor.moves.region[i] ?? 0;
    const loaded = labor.agents.carriedMg(i) > 0;
    offer.deed = 'none';
    if (facesFoe(player)) return offer;
    if (region === REGION_NEST) {
      if (loaded && this.#inStore(player.now)) offer.deed = 'store';
    } else if (this.#parts.plants[region - REGION_PLANT]) {
      this.#lookForAphids(state, labor, player.now, i, region - REGION_PLANT);
    } else if (!loaded) this.#lookForFood(state, player.now);
    return offer;
  }

  #inStore(at: Float32Array): boolean {
    const { zones, voxelMm } = this.#parts;
    const zone = zoneAt(zones, (at[0] ?? 0) / voxelMm, (at[1] ?? 0) / voxelMm);
    return zone !== null && (keepsStores(zone) || zone.purpose === 'treasury');
  }

  /** The nearest piece within her reach. */
  #lookForFood({ food }: SimState, at: Float32Array): void {
    const { planner, balance } = this.#parts;
    let nearest = balance.reachMm;
    for (const item of food?.items ?? []) {
      if (item.spoiled || item.eaten) continue;
      const away = Math.hypot(item.x - (at[0] ?? 0), item.z - (at[2] ?? 0));
      const gap = away - planner.radiusOf(item);
      if (gap >= nearest) continue;
      nearest = gap;
      this.#offer.deed = planner.carryOf(item.kind) === 'crop' ? 'drink' : 'bite';
      this.#offer.target = item.id;
    }
  }

  /** The aphids of plant `plant`, while there is room in her crop. */
  #lookForAphids(
    { aphids }: SimState,
    { agents }: ColonyLabor,
    at: Float32Array,
    i: number,
    plant: number,
  ): void {
    const herd = aphids?.byPlant(plant);
    if (!herd || herd.count < 1) return;
    const kind = carriedFood(agents.carryKind[i] ?? 0);
    if (kind !== null ? kind !== 'honeydew' : agents.carriedMg(i) > 0) return;
    const full = this.#parts.planner.tripMg('honeydew') * FULL_SHARE;
    if ((agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0) >= full) return;
    const nav = this.#parts.plants[plant];
    const reach = this.#parts.balance.reachMm;
    const anchor = this.#anchor;
    for (const cell of nav?.aphidCells ?? []) {
      nav?.anchor(cell, anchor, 0);
      const [x = 0, y = 0, z = 0] = anchor;
      if (Math.hypot(x - (at[0] ?? 0), y - (at[1] ?? 0), z - (at[2] ?? 0)) > reach) continue;
      this.#offer.deed = 'milk';
      this.#offer.target = plant;
      return;
    }
  }

  /** Her work's time is up; whether she goes on with another round. */
  #finish(
    state: SimState,
    labor: ColonyLabor,
    i: number,
    now: Pick<SystemContext, 'events' | 'bioMs'>,
  ): boolean {
    const { doing } = labor.player;
    if (doing === 'milk') return this.#milk(labor, i);
    if (doing === 'store') this.#store(state, labor, i, now);
    else this.#take(state, labor, i, now.events);
    return false;
  }

  #take(
    { food, squads }: SimState,
    { agents }: ColonyLabor,
    i: number,
    events: SystemContext['events'],
  ): void {
    const item = food?.byId(this.#item);
    if (!item) return;
    const { planner, ops } = this.#parts;
    const { kind } = item;
    const load = this.#load;
    const size = agents.ants[i]?.size ?? 1;
    const taken = ops.takeFood(item.id, planner.freshLoadMg(kind) * size, load, events);
    if (taken <= 0) return;
    const at = i * CARRY_STRIDE;
    agents.carryKind[i] = carryCode(kind);
    agents.carry[at + CARRY_SUGAR] = load.sugarMg;
    agents.carry[at + CARRY_PROTEIN] = load.proteinMg;
    agents.carry[at + CARRY_WATER] = load.waterMg;
    const rest = load.materialMg > 0 ? load.materialMg : planner.wasteOf(kind, taken);
    agents.carry[at + CARRY_WASTE] = rest;
    this.#plant = -1;
    // Out with a squad, her bite is the squad's, as any other's (M5-02g).
    const squad = squads?.player(this.#id);
    if (!squad) return;
    squad.took(load);
    events.emit({ type: 'SquadTook', slot: squad.slot });
  }

  /** One round at the aphids: whether her crop has room for another. */
  #milk({ agents }: ColonyLabor, i: number): boolean {
    const { planner, ops } = this.#parts;
    const at = i * CARRY_STRIDE + CARRY_SUGAR;
    const full = planner.tripMg('honeydew');
    const have = agents.carry[at] ?? 0;
    const plant = this.#offer.target;
    const got = ops.milkAphids(plant, planner.cropMg() * Math.max(0, 1 - have / full), this.#load);
    if (got > 0) {
      agents.carryKind[i] = carryCode('honeydew');
      agents.carry[at] = have + got;
      this.#plant = plant;
      this.#item = -1;
    }
    return have + got < full * FULL_SHARE;
  }

  /** Puts her load away, and tells where she had it from. */
  #store(
    state: SimState,
    { agents, jobs }: ColonyLabor,
    i: number,
    { events, bioMs }: Pick<SystemContext, 'events' | 'bioMs'>,
  ): void {
    const { ops, planner } = this.#parts;
    const at = i * CARRY_STRIDE;
    const food = carriedFood(agents.carryKind[i] ?? 0) !== null;
    ops.depositToStore('sugar', mg(agents.carry[at + CARRY_SUGAR] ?? 0));
    ops.depositToStore('protein', mg(agents.carry[at + CARRY_PROTEIN] ?? 0));
    ops.depositToStore('water', mg(agents.carry[at + CARRY_WATER] ?? 0));
    depositRest(ops, agents, i);
    agents.dropLoad(i);
    if (food) agents.ants[i]?.life.did(this.#plant >= 0 ? 'milkings' : 'loads', bioMs);
    const { aphids, marks } = state;
    const herd = aphids?.byPlant(this.#plant);
    if (herd && aphids) aphidNews(herd, aphids, events);
    const item = state.food?.byId(this.#item);
    if (item && worthTelling(item) && !marks?.covers('avoid', item.x, item.z)) {
      foodNews(jobs, planner, item, events);
    }
    this.#begin(this.#id);
  }
}

/** The colony hauls food by itself; the rare materials only the player's squads do (M5-05a). */
function worthTelling(item: FoodItem): boolean {
  return !item.spoiled && !item.eaten && !isMaterialKind(item.kind);
}
