import type { EventSink } from '../core/DomainEvent';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import { MS_PER_MINUTE } from '../core/units';
import type { PreyHerd } from '../prey/PreyHerd';
import { PREY_IDS_PER_SLOT, type PreyVisits } from '../prey/PreyVisits';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { GardenDays } from '../spider/SpiderSystem';
import type { SeasonOf } from '../time/Season';
import type { FoodItem } from '../world/FoodItem';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import type { SavedFeast } from './Feast';
import type { FeastBalance } from './StoryBalance';
import { isWeak } from './storyDraws';

const FOOD_SALT = hashString('feast-food');
const SPIDER_SALT = hashString('feast-spider');

export interface FeastParts {
  readonly seed: number;
  readonly days: GardenDays;
  readonly seasons: SeasonOf;
  readonly spawner: Pick<FoodSpawner, 'drop'>;
  readonly visits: Pick<PreyVisits, 'slotOf' | 'callNear'>;
  readonly balance: FeastBalance;
  readonly foodSlotMs: number;
  /** A colony with fewer workers, or in want, gets the feast without the spider. */
  readonly weakWorkers: number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The great feast (M5-03b, ADR-0129): a big piece of the season's food falls near the nest, and
 * a while later the wolf spider comes for the ants round it, unless nobody is there to answer
 * it or the colony is weak. It follows what the ants take, and tells how it ended. Runs before
 * the insects walk, so the spider keeps to the feast.
 */
export class FeastSystem implements SimSystem {
  readonly id = 'feast';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: FeastParts;

  constructor(parts: FeastParts) {
    this.#parts = parts;
  }

  /** The feast of garden day `day` falls now; false in a season without one, or with no room. */
  fall(state: SimState, day: number, events: EventSink): boolean {
    const { balance, seasons, spawner, seed, foodSlotMs } = this.#parts;
    const { story, food, clock } = state;
    if (!story || !food) return false;
    const now = clock.worldMs;
    const rng = drawRng(FOOD_SALT, seed, day);
    const foods = balance.foods[seasons.seasonAt(now)];
    const chosen = foods[Math.floor(rng.float() * foods.length)];
    const id = spareFoodId(food, now, foodSlotMs);
    if (!chosen || id < 0) return false;
    const { kind, scale } = chosen;
    const item = spawner.drop(kind, id, now, rng, { scale, ringMm: balance.ringMm });
    if (!item) return false;
    if (story.feast) this.#end(state, story.feast, events);
    food.add(item);
    state.sight?.seeFood(id);
    const [first, last] = balance.spiderMin;
    const wait = first + drawRng(SPIDER_SALT, seed, day).float() * (last - first);
    story.feast = {
      foodId: id,
      kind,
      since: now,
      until: item.freshUntil,
      wholeMg: item.leftMg,
      takenMg: 0,
      spiderAt: now + wait * MS_PER_MINUTE,
    };
    events.emit({ type: 'FoodAppeared', id, kind });
    events.emit({ type: 'FeastFallen', foodId: id, kind });
    return true;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { story, prey } = state;
    if (prey) prey.lure = null;
    if (!story?.feast) return;
    const item = state.food?.byId(story.feast.foodId) ?? null;
    if (!item || item.spoiled) {
      this.#end(state, story.feast, events);
      return;
    }
    if (item.takenMg !== story.feast.takenMg) {
      story.feast = { ...story.feast, takenMg: item.takenMg };
    }
    if (!prey) return;
    prey.lure = item;
    const { spiderAt } = story.feast;
    if (spiderAt === null || state.clock.worldMs < spiderAt) return;
    story.feast = { ...story.feast, spiderAt: null };
    if (dtSim <= this.#parts.awayStepMs) this.#callSpider(state, prey, item, events);
  }

  /** The spider comes for the ants at the feast: the day's own one, if that has not come yet. */
  #callSpider(state: SimState, herd: PreyHerd, item: FoodItem, events: EventSink): void {
    const { days, visits, weakWorkers } = this.#parts;
    const { colony, clock } = state;
    const now = clock.worldMs;
    const today = days.dayOf(now);
    // One driven off or killed lately leaves the colony alone for a while (MS-11).
    if (!colony || isWeak(colony, weakWorkers) || (herd.spiderDay ?? 0) > today) return;
    if (herd.full || herd.items.some(({ kind }) => kind === 'spider')) return;
    const id = visits.slotOf(now) * PREY_IDS_PER_SLOT + PREY_IDS_PER_SLOT - 1;
    if (herd.byId(id)) return;
    herd.add(visits.callNear(id, 'spider', now, item, this.#parts.balance.spiderFromMm));
    herd.spiderDay = today;
    events.emit({ type: 'SpiderCame', id });
  }

  /** It is gone: eaten up while it was good, or what the ants left has spoiled. */
  #end(state: SimState, feast: SavedFeast, events: EventSink): void {
    const { food, story, clock } = state;
    if (!story) return;
    const eaten = !food?.byId(feast.foodId) && clock.worldMs < feast.until;
    const takenMg = eaten ? feast.wholeMg : feast.takenMg;
    story.feast = null;
    events.emit({ type: 'FeastOver', foodId: feast.foodId, kind: feast.kind, eaten, takenMg });
  }
}
