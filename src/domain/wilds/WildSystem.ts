import type { Ant } from '../colony/Ant';
import { hashString } from '../core/hash';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import { foodNews } from '../labor/brain/news';
import type { DemandPlanner } from '../labor/DemandPlanner';
import type { Shelter } from '../labor/Shelter';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { GardenDays } from '../spider/SpiderSystem';
import { AntsAt } from '../squad/AntsAt';
import { storyRng } from '../story/storyDraws';
import type { AirOf, SeasonOf } from '../time/Season';
import type { FoodItem } from '../world/FoodItem';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import { perilous } from './perils';
import type { WildBalance } from './WildBalance';
import { WILD_UPGRADES, type WildSite, type Wilds } from './Wilds';

const FOOD_SALT = hashString('wild-food');
const PREY_SALT = hashString('wild-prey');

export interface WildParts {
  readonly seed: number;
  readonly sites: readonly WildSite[];
  readonly days: GardenDays;
  readonly climate: SeasonOf & AirOf;
  readonly spawner: Pick<FoodSpawner, 'leave' | 'isFree'>;
  readonly planner: Pick<DemandPlanner, 'slotsFor'>;
  readonly foodSlotMs: number;
  readonly shelter: Shelter;
  readonly difficulty: DifficultyPolicy;
  readonly balance: WildBalance;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The forest's special areas (M7-07, ADR-0131): the ants come upon a passage, the player leads a
 * trail there and has it opened (an upgrade); from then on its own food turns up in it, and its
 * own peril takes a gatherer now and then. Runs with the hunts, before the work.
 */
export class WildSystem implements SimSystem {
  readonly id = 'wilds';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: WildParts;
  readonly #ants = new AntsAt();

  constructor(parts: WildParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { wilds } = context.state;
    if (!wilds || !context.state.colony) return;
    for (const site of this.#parts.sites) {
      if (wilds.isOpen(site.id)) {
        this.#feed(context, wilds, site);
        this.#remind(context, site);
        this.#threaten(context, wilds, site);
      } else this.#discover(context, wilds, site);
    }
  }

  /** The passage is found once an ant walked there, and open once its upgrade is made. */
  #discover(context: SystemContext, wilds: Wilds, site: WildSite): void {
    const { state, events } = context;
    const { sight, clock, colony } = state;
    const { id, passage } = site;
    if (!wilds.found(id)) {
      if (!sight?.explored(sight.squareAt(passage.x, passage.z))) return;
      wilds.change(id, { foundAt: clock.worldMs });
      events.emit({ type: 'WildFound', place: id });
    }
    if ((colony?.projects.level(WILD_UPGRADES[id]) ?? 0) < 1) return;
    const { balance, days } = this.#parts;
    const now = clock.worldMs;
    const day = days.dayOf(now);
    const foodSlot = Math.floor(now / balance.slotMs);
    wilds.change(id, { openedAt: now, foodSlot, perilAt: now + balance.settleMs, day });
    events.emit({ type: 'WildOpened', place: id });
    this.#grow(context, site, foodSlot, now);
  }

  /** Every slot since the last step may have brought a piece, in one long step as in many. */
  #feed(context: SystemContext, wilds: Wilds, site: WildSite): void {
    const { balance, climate, seed } = this.#parts;
    const { food } = balance.places[site.id];
    const slot = Math.floor(context.state.clock.worldMs / balance.slotMs);
    const last = wilds.of(site.id).foodSlot;
    if (slot <= last) return;
    wilds.change(site.id, { foodSlot: slot });
    for (let k = last + 1; k <= slot; k++) {
      const at = k * balance.slotMs;
      const chance = food.chance * food.seasons[climate.seasonAt(at)];
      if (storyRng(FOOD_SALT ^ hashString(site.id), seed, k).chance(chance)) {
        this.#grow(context, site, k, at);
      }
    }
  }

  /** Slot `slot`'s piece of the area's food lies there from garden time `at`; the ants know it. */
  #grow({ state, events }: SystemContext, site: WildSite, slot: number, at: number): void {
    const { balance, spawner, planner, seed, foodSlotMs } = this.#parts;
    const { food } = state;
    const id = food ? spareFoodId(food, at, foodSlotMs) : -1;
    if (!food || id < 0) return;
    const { kind, scale } = balance.places[site.id].food;
    const rng = storyRng(FOOD_SALT ^ hashString(`${site.id}-spot`), seed, slot);
    const size = scale[0] + (scale[1] - scale[0]) * rng.float();
    const yaw = rng.float() * 2 * Math.PI;
    for (let attempt = 0; attempt < balance.attempts; attempt++) {
      const angle = rng.float() * 2 * Math.PI;
      const away = Math.sqrt(rng.float()) * site.radiusMm * 0.75;
      const spot = { x: site.x + Math.cos(angle) * away, z: site.z + Math.sin(angle) * away, yaw };
      if (!spawner.isFree(spot.x, spot.z)) continue;
      const item = spawner.leave(kind, id, spot, at, size ** 3);
      // Come and gone within one long step.
      if (item.goneAt <= state.clock.worldMs) return;
      food.add(item);
      state.sight?.seeFood(id);
      events.emit({ type: 'FoodAppeared', id, kind });
      // No scout has to find it: the gatherers know the place.
      if (state.labor) foodNews(state.labor.jobs, planner, item, events);
      return;
    }
  }

  /** Food whose hauling was called off (an avoid mark, since lifted) is known again. */
  #remind({ state, events }: SystemContext, site: WildSite): void {
    const { food, labor } = state;
    if (!food || !labor) return;
    for (const item of food.items) {
      if (this.#fetched(state, item, site)) {
        foodNews(labor.jobs, this.#parts.planner, item, events);
      }
    }
  }

  /** Whether `item` is the area's own food, and the gatherers may go for it. */
  #fetched({ marks }: SimState, item: FoodItem, site: WildSite): boolean {
    if (item.kind !== this.#parts.balance.places[site.id].food.kind) return false;
    if (item.spoiled || item.eaten || marks?.covers('avoid', item.x, item.z)) return false;
    return Math.hypot(item.x - site.x, item.z - site.z) <= site.radiusMm;
  }

  #threaten(context: SystemContext, wilds: Wilds, site: WildSite): void {
    const { state, dtSim } = context;
    const { balance, days, awayStepMs } = this.#parts;
    const now = state.clock.worldMs;
    const away = dtSim > awayStepMs;
    const day = days.dayOf(now);
    if (wilds.of(site.id).day !== day) wilds.change(site.id, { day, lostToday: 0 });
    if (!away && wilds.of(site.id).lostAway > 0) wilds.change(site.id, { lostAway: 0 });
    const { perilAt, lostToday, lostAway } = wilds.of(site.id);
    if (now < perilAt || lostToday >= this.#most(state, site)) return;
    if (away && lostAway >= balance.awayMost) return;
    if (!this.#perilous(state, site) || this.#guarded(state, site, away)) return;
    const ant = away ? this.#unseen(state, site) : this.#ants.gatherer(state, site, site.radiusMm);
    if (!ant) return;
    const { everyMs } = balance.places[site.id].peril;
    wilds.change(site.id, { perilAt: now + everyMs, lostToday: lostToday + 1 });
    if (away) wilds.change(site.id, { lostAway: lostAway + 1 });
    this.#strike(context, site, ant);
  }

  /** Whether the area's peril is about now. */
  #perilous({ clock, weather }: SimState, site: WildSite): boolean {
    const { balance, climate, days } = this.#parts;
    const { worldMs } = clock;
    const at = { worldMs, minute: days.minuteOfDay(worldMs), climate, weather };
    return perilous(balance.places[site.id].peril.kind, at, balance.perils);
  }

  /** Enough ants frighten a hunter off; the sun and the water care nothing for them. */
  #guarded(state: SimState, site: WildSite, away: boolean): boolean {
    const { guard, places } = this.#parts.balance;
    if (places[site.id].peril.kind !== 'centipede') return false;
    const { strength, nearMm } = guard;
    return this.#ants.strength(state, site, nearMm, away) >= strength;
  }

  #most({ colony }: SimState, site: WildSite): number {
    const { balance, difficulty } = this.#parts;
    const share = Math.floor((colony?.workers ?? 0) * balance.mostShare * difficulty.huntToll);
    return Math.min(balance.places[site.id].peril.mostADay, share);
  }

  /** In time nobody watched: one of the workers, if they go out and something calls them there. */
  #unseen(state: SimState, site: WildSite): Ant | null {
    const { shelter, seed } = this.#parts;
    if (shelter.keepsIn(state) || state.day?.nightRest) return null;
    if (state.temporary?.seal.keepsIn) return null;
    if (!state.food?.items.some((item) => this.#fetched(state, item, site))) return null;
    const workers = state.colony?.population.agents.filter(({ caste }) => caste === 'worker') ?? [];
    const hour = Math.floor(state.clock.worldMs / 3_600_000);
    const roll = storyRng(PREY_SALT ^ hashString(site.id), seed, hour).float();
    return workers[Math.floor(roll * workers.length)] ?? null;
  }

  /** The ant is lost, or, where nobody dies, frightened home. */
  #strike({ state, events, bioMs }: SystemContext, site: WildSite, ant: Ant): void {
    const { colony, squads, clock } = state;
    const { difficulty, balance } = this.#parts;
    if (!colony) return;
    const killed = difficulty.huntKills && !difficulty.spares(colony.workers, colony.heldWorkers);
    if (killed) {
      squads?.lose(ant.id);
      colony.lose(ant, 'wild', bioMs, 0, events);
      colony.corpses.remove(ant.id);
    } else squads?.hurt(ant.id, clock.worldMs + balance.scaredMs);
    events.emit({ type: 'WildStruck', place: site.id, antId: ant.id, killed });
  }
}
