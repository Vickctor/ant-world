import { newStorm, Storm } from '../climate/Storm';
import type { EventSink } from '../core/DomainEvent';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { GardenDays } from '../spider/SpiderSystem';
import type { SeasonOf } from '../time/Season';
import type { StoryBalance } from './StoryBalance';
import { isWeak } from './storyDraws';
import { SPELL_KINDS, type SpellKind } from './WinterSpell';

const GAP_SALT = hashString('story-gap');
const MINUTE_SALT = hashString('story-minute');
const TURN_SALT = hashString('story-turn');
const SPELL_SALT = hashString('story-spell');

export interface StoryParts {
  readonly seed: number;
  readonly days: GardenDays;
  readonly seasons: SeasonOf;
  readonly difficulty: DifficultyPolicy;
  readonly balance: StoryBalance;
  /** Lets the feast of a garden day fall now (M5-03b); false when none can. */
  readonly feast: { fall(state: SimState, day: number, events: EventSink): boolean };
  /** How long a garden hour of weather is (ms). */
  readonly hourMs: number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The forest's storyteller (M5-03a, ADR-0127): every two or three garden days a great event
 * may come. Its day, its minute and the roll are drawn from the seed and the day, so they are
 * the same live and away; whether the colony can bear it is asked when the omen would come. A
 * weak colony never gets a second trouble at a time, and in kid mode no two bad ones follow
 * each other. When it is not a cloudburst it is a feast (M5-03b), but in winter. Runs before the weather, which pours the rain it plans.
 */
export class StorySystem implements SimSystem {
  readonly id = 'story';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: StoryParts;

  constructor(parts: StoryParts) {
    this.#parts = parts;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { story, weather, colony } = state;
    if (!story || !weather || !colony) return;
    const away = dtSim > this.#parts.awayStepMs;
    // The player left before it came: nobody can answer it, so it is a mild one.
    if (away && weather.storm?.doneSlot === null) weather.storm.mild = true;
    const { days, balance } = this.#parts;
    const now = state.clock.worldMs;
    const today = days.dayOf(now);
    if (story.nextDay === null) story.nextDay = today + this.#gap(today);
    if (today < story.nextDay) return;
    const [first, last] = balance.omenMin;
    const minute = first + Math.floor(this.#draw(MINUTE_SALT, story.nextDay) * (last - first));
    if (today === story.nextDay && days.minuteOfDay(now) < minute) return;
    const day = story.nextDay;
    const bad = this.#rains(state, now, day);
    story.nextDay = today + this.#gap(today);
    if (!bad) {
      story.last = this.#calm(state, day, events);
      return;
    }
    story.last = 'cloudburst';
    const { aheadHours, hours } = balance.cloudburst;
    const from = Math.floor(now / this.#parts.hourMs) + 1 + aheadHours;
    planStorm(state, from, hours, away, this.#parts.hourMs, events);
  }

  /** A day without a cloudburst: a winter's event in winter, else the season's feast. */
  #calm(state: SimState, day: number, events: EventSink) {
    const { seasons, balance, hourMs, feast, seed } = this.#parts;
    const now = state.clock.worldMs;
    if (seasons.seasonAt(now) !== 'winter') {
      return feast.fall(state, day, events) ? 'feast' : 'quiet';
    }
    const roll = drawRng(SPELL_SALT, seed, day).float();
    const kind = SPELL_KINDS[Math.floor(roll * SPELL_KINDS.length)] ?? 'thaw';
    beginSpell(state, kind, balance.winter.hours * hourMs, events);
    return 'quiet';
  }

  #gap(day: number): number {
    const [least, most] = this.#parts.balance.gapDays;
    return least + Math.floor(this.#draw(GAP_SALT, day) * (most - least + 1));
  }

  /** Whether day `day`'s event is a cloudburst, and the colony can bear one now. */
  #rains(state: SimState, now: number, day: number): boolean {
    const { balance, difficulty, seasons } = this.#parts;
    const { chance, modeScale } = balance.cloudburst;
    const odds = chance[seasons.seasonAt(now)] * modeScale[difficulty.id];
    return this.#draw(TURN_SALT, day) < odds && this.#bears(state);
  }

  #bears({ colony, prey, story, weather }: SimState): boolean {
    const { cloudburst } = this.#parts.balance;
    if (!colony || colony.workers < cloudburst.minWorkers) return false;
    if (weather?.storm && !weather.storm.over) return false;
    const again = story?.last === 'cloudburst';
    if (again && this.#parts.difficulty.id === 'kid') return false;
    if (!isWeak(colony, cloudburst.weakWorkers)) return true;
    return !again && !(prey?.items.some(({ kind }) => kind === 'spider') ?? false);
  }

  #draw(salt: number, day: number): number {
    return drawRng(salt, this.#parts.seed, day).float();
  }
}

/** A winter's event of `kind` begins, to hold `lastsMs` (M10-03). */
export function beginSpell(
  state: SimState,
  kind: SpellKind,
  lastsMs: number,
  events: EventSink,
): void {
  if (!state.story) return;
  const fromMs = state.clock.worldMs;
  state.story.winter = { kind, fromMs, untilMs: fromMs + lastsMs };
  events.emit({ type: 'WinterSpellBegan', kind });
}

/** A cloudburst comes: `hours` of it from garden hour `from`. The weather takes it from there. */
export function planStorm(
  state: SimState,
  from: number,
  hours: number,
  mild: boolean,
  hourMs: number,
  events: EventSink,
): void {
  if (!state.weather) return;
  state.weather.storm = new Storm(newStorm(from, from + hours - 1, mild));
  events.emit({ type: 'CloudburstComing', startsAt: from * hourMs });
}
