import type { Ant } from '@domain/colony/Ant';
import type { Population } from '@domain/colony/Population';
import type { Resource } from '@domain/colony/Stores';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { mainOf } from '@domain/labor/DemandPlanner';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { guardsToScare } from '@domain/projects/upgradeEffects';
import type { Simulation } from '@domain/sim/Simulation';
import { LentWorkers } from '@domain/squad/LentWorkers';
import type { Carried, Squad } from '@domain/squad/Squad';
import type { Squads } from '@domain/squad/Squads';
import type { FoodKind } from '@domain/world/FoodItem';
import { isMaterialKind } from '@domain/world/FoodItem';
import { REGION_SURFACE } from '@domain/world/Region';

/**
 * Why a squad rests in the nest: the player's alarm (MS-11), the weather (or a note's answer), the
 * midday heat, the night.
 */
export type SquadRest = 'alarm' | 'weather' | 'midday' | 'night';

/** One of the player's squads (MS-05b): where it was sent, for what, and how it is getting on. */
export interface SquadInfo {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** The food it was sent for; null for a place. */
  readonly food: FoodKind | null;
  /** What that food mostly is: the store whose room decides whether it is fetched (M3-02c). */
  readonly foodMain: Resource | null;
  /** The living insect it hunts (MS-09), and whether it has set on it; null and false if none. */
  readonly prey: PreyKind | null;
  readonly preyId: number | null;
  readonly attacking: boolean;
  /** The strength that insect has left, 0–1; null when it hunts none. */
  readonly vigour: number | null;
  /** The ants it lost since it was last sent. */
  readonly lost: number;
  /** Its ants' ids; the same array while they are the same. */
  readonly members: readonly number[];
  /** How many of them are soldiers (M8-01b). */
  readonly soldiers: number;
  /** How many of them are in its circle now. */
  readonly arrived: number;
  /** Bites and crops its ants took since the last order. */
  readonly loads: number;
  /** What of each nutrient they took (mg; M5-02g). */
  readonly carried: Carried;
  /** Why it rests in the nest now; null when it is out. */
  readonly rest: SquadRest | null;
  /** The favourite at its head and the tasks behind it (M10-04); null and 0 for none. */
  readonly leader: number | null;
  readonly leaderLed: number;
}

export interface SquadsInfo {
  /** Changes when a squad is formed, sent elsewhere or ends, and when it loses an ant. */
  readonly version: number;
  /** The ants in no work, in no squad and laying no trail. */
  readonly idle: number;
  /** The guards at their posts, who can be called into a squad (MS-10). */
  readonly guards: number;
  /** Those a new squad can have: the idle ones and the guards. */
  readonly free: number;
  /** The soldiers among those (M8-01b): they go first. */
  readonly freeSoldiers: number;
  /** The outside workers a hunt may borrow beside them (M8-15). */
  readonly lendable: number;
  /** The soldiers a hunt can have: of those working outside too. */
  readonly huntSoldiers: number;
  /** The ants hurt in a hunt, resting in the nest (MS-09): in no squad, but not free. */
  readonly resting: number;
  readonly squads: readonly SquadInfo[];
  /** The guard posts (MS-10), the entrance's too while none is marked. */
  readonly posts: readonly PostInfo[];
  /** How many times as much a soldier counts for in a fight by its skill (M5-04b). */
  readonly might: number;
  /** How many guards make a post strong: fewer with brave guards (M5-04). */
  readonly strongAt: number;
}

/** A guard post (MS-10): where it is and who keeps it. */
export interface PostInfo {
  /** 1 … the most the player may mark; 0: the entrance's. */
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly guards: number;
  /** How many of them are soldiers (M8-01b). */
  readonly soldiers: number;
  /** How many of them are in its circle now. */
  readonly arrived: number;
  /** Its guards now in a squad of the player's. */
  readonly called: number;
  /** Its guards go for the spider. */
  readonly fighting: boolean;
  /** Why they rest in the nest now; null when they are out. */
  readonly rest: SquadRest | null;
}

/** A squad's ant at most this far outside the circle is there (mm): it stands where it can. */
const EDGE_MM = 8;

/** Answers what the player's squads are doing (MS-05b, ADR-0064). */
export class SquadAnswers {
  readonly #simulation: Simulation;
  readonly #labor: ColonyLabor;
  readonly #pos = new Float32Array(3);
  readonly #lent = new LentWorkers();
  /** How many of each squad are there, by slot; counted anew for every answer. */
  readonly #there = new Map<number, number>();
  /** How many soldiers each squad and watch has, by slot (M8-01b); counted with `#there`. */
  readonly #soldiers = new Map<number, number>();
  /** The members by slot, as of `#version`. */
  readonly #members = new Map<number, readonly number[]>();
  #version = -1;

  constructor(simulation: Simulation, labor: ColonyLabor) {
    this.#simulation = simulation;
    this.#labor = labor;
  }

  info(): SquadsInfo | null {
    const { squads, colony, shares, trails } = this.#simulation;
    if (!squads || !colony || !shares) return null;
    if (squads.version !== this.#version) {
      this.#version = squads.version;
      this.#members.clear();
      for (const squad of squads.list) this.#members.set(squad.slot, [...squad.ants]);
    }
    this.#count(squads);
    const free = this.#countSoldiers(squads, colony.population);
    const reserve = shares.crewOf(colony.population.countBy('worker')).reserve;
    const idle = Math.max(0, reserve - squads.size - (trails?.size ?? 0));
    const guards = squads.guards ? squads.guards.size - squads.guards.called : 0;
    const lendable = this.#lent.more(this.#simulation);
    const guardSoldiers = this.#guardSoldiers(squads);
    return {
      version: squads.version,
      resting: squads.resting,
      ...{ idle, guards, free: idle + guards, lendable },
      freeSoldiers: Math.min(free, idle) + guardSoldiers,
      huntSoldiers: Math.min(free, idle + lendable) + guardSoldiers,
      squads: squads.list.map((squad) => this.#squad(squad, squads.sheltering)),
      posts: this.#posts(squads),
      might: colony.projects.skills.might,
      strongAt: squads.guards ? guardsToScare(colony.projects, squads.guards.rules.strong) : 0,
    };
  }

  #posts({ guards, sheltering }: Squads): readonly PostInfo[] {
    return (guards?.posts ?? []).map((post) => {
      const { slot, x, z, watch } = post;
      return {
        ...{ slot, x, z, radiusMm: guards?.rules.radiusMm ?? 0, guards: watch.size },
        soldiers: this.#soldiers.get(watch.slot) ?? 0,
        arrived: this.#there.get(watch.slot) ?? 0,
        called: (guards?.belonging(post) ?? 0) - watch.size,
        fighting: watch.order.prey !== null,
        rest: this.#rest(watch, sheltering),
      };
    });
  }

  #squad(squad: Squad, sheltering: boolean): SquadInfo {
    const { x, z, radiusMm, item, prey } = squad.order;
    const members = this.#members.get(squad.slot) ?? [];
    const hunted = prey === null ? null : (this.#simulation.prey?.byId(prey) ?? null);
    const food = item === null ? null : (this.#simulation.food?.byId(item) ?? null);
    return {
      slot: squad.slot,
      x,
      z,
      radiusMm,
      food: food?.kind ?? null,
      // A rare material waits for the treasury, not the stores (M5-05a).
      foodMain: food && !isMaterialKind(food.kind) ? mainOf(food) : null,
      prey: hunted?.kind ?? null,
      preyId: prey,
      attacking: squad.attacking,
      vigour: hunted?.vigour ?? null,
      lost: Math.max(0, squad.sent - squad.size),
      members,
      soldiers: this.#soldiers.get(squad.slot) ?? 0,
      arrived: this.#there.get(squad.slot) ?? 0,
      loads: squad.loads,
      carried: squad.carried,
      rest: this.#rest(squad, sheltering),
      leader: squad.leader,
      leaderLed: this.#led(squad.leader),
    };
  }

  #led(leader: number | null): number {
    const { colony } = this.#simulation;
    return leader === null ? 0 : (colony?.population.byId(leader)?.life.led ?? 0);
  }

  #rest(squad: Squad, sheltering: boolean): SquadRest | null {
    const { day, temporary } = this.#simulation;
    if (sheltering && (temporary?.alarmUntil ?? null) !== null) return 'alarm';
    if (sheltering) return day?.middayRest ? 'midday' : 'weather';
    return day?.nightRest && !squad.order.awake ? 'night' : null;
  }

  /** Counts the soldiers of every squad and watch; returns how many are in none, and free. */
  #countSoldiers(squads: Squads, population: Population): number {
    this.#soldiers.clear();
    if (population.soldiers === 0) return 0;
    let free = 0;
    for (const ant of population.agents) {
      if (!ant.soldier) continue;
      const squad = squads.of(ant.id);
      if (squad) this.#soldiers.set(squad.slot, (this.#soldiers.get(squad.slot) ?? 0) + 1);
      else if (this.#canGo(squads, ant)) free++;
    }
    return free;
  }

  #canGo(squads: Squads, ant: Ant): boolean {
    return !ant.leaving && !squads.has(ant.id) && !this.#simulation.trails?.has(ant.id);
  }

  #guardSoldiers({ guards }: Squads): number {
    let n = 0;
    for (const { watch } of guards?.posts ?? []) n += this.#soldiers.get(watch.slot) ?? 0;
    return n;
  }

  /** Counts the ants in their squads' circles. */
  #count(squads: Squads): void {
    this.#there.clear();
    if (squads.list.length === 0 && !squads.guards?.size) return;
    const { agents, moves } = this.#labor;
    for (let i = 0; i < agents.count; i++) {
      const squad = squads.of(agents.ids[i] ?? 0);
      if (!squad || moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, this.#pos, 0);
      const { x, z, radiusMm } = squad.order;
      const away = Math.hypot((this.#pos[0] ?? 0) - x, (this.#pos[2] ?? 0) - z);
      if (away > radiusMm + EDGE_MM) continue;
      this.#there.set(squad.slot, (this.#there.get(squad.slot) ?? 0) + 1);
    }
  }
}

/** Null where no ants walk (a game without a colony). */
export function squadAnswers(
  simulation: Simulation,
  labor: ColonyLabor | null | undefined,
): SquadAnswers | null {
  return labor ? new SquadAnswers(simulation, labor) : null;
}
