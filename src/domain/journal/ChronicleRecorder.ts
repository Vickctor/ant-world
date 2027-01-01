import type { DomainEvent, DomainEventOf, EventSink } from '../core/DomainEvent';
import { MS_PER_DAY } from '../core/units';
import type { EventTap } from '../sim/EventTap';
import type { SimState } from '../sim/SimState';
import type { FoodKind } from '../world/FoodItem';
import type { ChronicleScribe } from './ChronicleScribe';

/** The weathers whose start is a line of the chronicle. */
const TOLD_WEATHER = ['rain', 'drought', 'heat', 'snow'] as const;

const NOWHERE: EventSink = { emit: () => {} };

/** From how big a loss the chronicle tells of it (M5-03b, content/balance/chronicle.ts). */
export interface LossMarks {
  /** Ants lost in one hunt; Infinity where nobody dies. */
  readonly hunt: number;
  /** Aphids a ladybird larva ate on one visit. */
  readonly aphids: number;
}

const NO_LOSSES: LossMarks = {
  hunt: Number.POSITIVE_INFINITY,
  aphids: Number.POSITIVE_INFINITY,
};

/**
 * Lets the model's events through to where they go (the live bus, or the away journal during a
 * catch-up) and writes the chronicle's lines from them on the way (M2-07c, ADR-0043): so the
 * story is the same live and away, and an event is told once. It also counts the day's
 * hatchings, losses and foods for the daily row.
 */
export class ChronicleRecorder implements EventTap, EventSink {
  readonly #scribe: ChronicleScribe;
  readonly #feasts: readonly FoodKind[];
  readonly #losses: LossMarks;
  #inner: EventSink = NOWHERE;
  #state: SimState | null = null;

  constructor(scribe: ChronicleScribe, feasts: readonly FoodKind[], losses: LossMarks = NO_LOSSES) {
    this.#losses = losses;
    this.#scribe = scribe;
    this.#feasts = feasts;
  }

  /** The sink for one step: `state`'s events, passed on to `inner`. */
  through(state: SimState, inner: EventSink): EventSink {
    this.#state = state;
    this.#inner = inner;
    return this;
  }

  emit(event: DomainEvent): void {
    const state = this.#state;
    if (state?.colony) this.#note(state, event);
    this.#inner.emit(event);
  }

  /** The colony's winter began or ended (M4-02b); moving chambers is no line. */
  #winter(state: SimState, event: DomainEventOf<'WinterBegan' | 'WinterEnded'>): void {
    if (event.type === 'WinterEnded') this.#scribe.write(state, 'winterEnded');
    else if (!event.moved) this.#scribe.write(state, 'winterBegan');
  }

  /** A weather worth a line began, or a cloudburst passed (M5-03a). */
  #sky(state: SimState, event: DomainEventOf<'WeatherChanged' | 'CloudburstOver'>): void {
    if (event.type === 'CloudburstOver') {
      const param = event.flooded ? 'flooded' : 'dry';
      this.#scribe.write(state, 'cloudburst', { param, count: event.ants });
      return;
    }
    for (const kind of TOLD_WEATHER) {
      if (event.kind === kind) this.#scribe.writeOnce(state, kind);
    }
  }

  #note(state: SimState, event: DomainEvent): void {
    const watch = state.chronicle.watch;
    switch (event.type) {
      case 'StampEarned':
        this.#scribe.write(state, 'stamp', { param: event.id });
        return;
      case 'AntHatched':
      case 'QueenRaised':
        this.#born(state, event);
        return;
      case 'AntDeparted':
        watch.departed++;
        if (event.familiar) this.#farewell(state, event.antId, event.cause, event.favourite);
        return;
      default:
        this.#guest(state, event);
    }
  }

  /** What the forest's beasts did. */
  #guest(state: SimState, event: DomainEvent): void {
    switch (event.type) {
      case 'AphidsEaten':
      case 'AphidEggsLaid':
      case 'LadybirdLeft':
        this.#aphidsLost(state, event);
        return;
      case 'SpiderLeft':
      case 'AmbushGone':
      case 'WebGone':
      case 'BirdLeft':
        this.#spider(state, event);
        return;
      default:
        this.#garden(state, event);
    }
  }

  /** What happened in the garden, and the seasons. */
  #garden(state: SimState, event: DomainEvent): void {
    const watch = state.chronicle.watch;
    switch (event.type) {
      case 'WeatherChanged':
      case 'CloudburstOver':
        this.#sky(state, event);
        return;
      case 'FoodEaten':
        if (event.kind !== 'water') watch.foods++;
        this.#eaten(state, event);
        return;
      case 'FeastOver':
        this.#bounty(state, event);
        return;
      case 'HuntEnded':
        this.#hunt(state, event);
        return;
      case 'WildFound':
      case 'WildOpened':
      case 'WildStruck':
        this.#wild(state, event);
        return;
      case 'AphidsFound':
        this.#scribe.writeOnce(state, 'aphids');
        return;
      case 'WinterBegan':
      case 'WinterEnded':
        this.#winter(state, event);
        return;
      default:
        this.#alates(state, event);
    }
  }

  /** The winged ants and their flight (M6): the stars are the line's code. */
  #alates(state: SimState, event: DomainEvent): void {
    if (event.type === 'FlightOver') {
      const { stars, queensAway: count } = event;
      this.#scribe.write(state, 'flight', { param: String(stars), count });
    } else if (event.type === 'AlatesGrown') {
      this.#scribe.write(state, 'alatesGrown', { count: event.queens });
    } else if (event.type === 'AlatesGone') {
      this.#scribe.write(state, 'alatesGone', { count: event.count });
    }
  }

  #bounty(state: SimState, { kind, takenMg }: DomainEventOf<'FeastOver'>): void {
    this.#scribe.write(state, 'bounty', { param: kind, count: Math.round(takenMg) });
  }

  #spider(
    state: SimState,
    event: DomainEventOf<'SpiderLeft' | 'WebGone' | 'BirdLeft' | 'AmbushGone'>,
  ): void {
    if (event.type === 'AmbushGone') this.#ambush(state, event);
    else if (event.type === 'BirdLeft') {
      // One that went away hungry is no story.
      if (event.caught > 0) this.#scribe.write(state, 'bird', { count: event.caught });
    } else if (event.type === 'WebGone') this.#scribe.write(state, 'web', webStory(event));
    else this.#scribe.write(state, 'spider', spiderStory(event));
  }

  /** One that lay in wait went away (MV-04). */
  #ambush(state: SimState, { kind, caught, known, killed }: DomainEventOf<'AmbushGone'>): void {
    const param = caught === 0 ? 'none' : killed ? 'caught' : 'scared';
    if (known) this.#scribe.write(state, kind, { param, count: caught });
  }

  /** A special area found or opened, or the first ant of the day lost in one (M7-07). */
  #wild(state: SimState, event: DomainEventOf<'WildFound' | 'WildOpened' | 'WildStruck'>): void {
    const param = event.place;
    if (event.type === 'WildFound') this.#scribe.write(state, 'wildFound', { param });
    else if (event.type === 'WildOpened') this.#scribe.write(state, 'wildOpened', { param });
    else if (event.killed) this.#scribe.writeOnce(state, 'wildLoss', { param });
  }

  /** A big piece carried home whole; the great feast has a line of its own (M5-03b). */
  #eaten(state: SimState, { id, kind }: DomainEventOf<'FoodEaten'>): void {
    if (!this.#feasts.includes(kind) || state.story?.feast?.foodId === id) return;
    this.#scribe.writeOnce(state, 'feast', { param: kind });
  }

  /** A hunt's kill, and its heavy toll (M5-03b). */
  #hunt(state: SimState, { outcome, prey, lost }: DomainEventOf<'HuntEnded'>): void {
    if (outcome === 'killed' && prey) this.#scribe.writeOnce(state, 'hunt', { param: prey });
    if (lost < this.#losses.hunt) return;
    this.#scribe.write(state, 'huntLoss', { count: lost, ...(prey ? { param: prey } : {}) });
  }

  /** Aphids of a plant the colony tends: many eaten, or the last dead in the cold (M5-03b). */
  #aphidsLost(
    state: SimState,
    event: DomainEventOf<'AphidsEaten' | 'AphidEggsLaid' | 'LadybirdLeft'>,
  ): void {
    if (event.type === 'LadybirdLeft') {
      if (event.driven) this.#scribe.writeOnce(state, 'ladybirdDriven');
      else if (event.eaten >= this.#losses.aphids) {
        this.#scribe.writeOnce(state, 'aphidsEaten', { count: event.eaten });
      }
    } else if (event.type === 'AphidsEaten') {
      if (event.count < this.#losses.aphids) return;
      this.#scribe.writeOnce(state, 'aphidsEaten', { count: event.count });
    } else if (state.aphids?.byPlant(event.plant)?.known) {
      this.#scribe.writeOnce(state, 'aphidsGone');
    }
  }

  /** A known ant's end; a favourite's tells how many days it lived (M2-07d). */
  /** A worker is counted for the day; a new queen (M10-08) gets a line of her own. */
  #born(state: SimState, event: DomainEventOf<'AntHatched' | 'QueenRaised'>): void {
    if (event.type === 'AntHatched') {
      state.chronicle.watch.hatched++;
      return;
    }
    const { antId } = event;
    const name = state.colony?.population.byId(antId)?.name;
    this.#scribe.write(state, 'queenRaised', { antId, ...(name ? { name } : {}) });
  }

  #farewell(state: SimState, antId: number, cause: string, favourite: boolean): void {
    const memory = state.colony?.departed.byId(antId);
    const name = memory ? { name: memory.name } : {};
    // A leader is remembered for what it led (M10-04).
    if (memory && memory.life.led > 0) {
      const led = memory.life.led;
      this.#scribe.write(state, 'leaderLost', { antId, param: cause, count: led, ...name });
      return;
    }
    if (favourite && memory) {
      const days = Math.max(0, Math.floor((memory.leftAt - memory.bornAt) / MS_PER_DAY));
      this.#scribe.write(state, 'favourite', { antId, param: cause, count: days, ...name });
      return;
    }
    this.#scribe.write(state, 'farewell', { antId, param: cause, ...name });
  }
}

/** What the spider's visit came to (MS-11): driven off, or the ants it caught or frightened. */
function spiderStory({ driven, caught, killed }: DomainEventOf<'SpiderLeft'>) {
  return driven ? { param: 'driven' } : toll({ caught, killed });
}

/** What the web across the ants' way came to (M7-06): torn down, or the ants it caught. */
function webStory({ torn, caught, killed }: DomainEventOf<'WebGone'>) {
  return torn ? { param: 'torn' } : toll({ caught, killed });
}

/** The ants a hunter caught, or frightened where nobody dies. */
function toll({ caught, killed }: { readonly caught: number; readonly killed: boolean }) {
  return { param: caught === 0 ? 'none' : killed ? 'caught' : 'scared', count: caught };
}
