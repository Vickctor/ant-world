import type { DomainEvent, DomainEventOf, EventSink, EventTap } from '../core/DomainEvent';
import { MS_PER_DAY } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { FoodKind } from '../world/FoodItem';
import type { ChronicleScribe } from './ChronicleScribe';

/** The weathers whose start is a line of the chronicle. */
const TOLD_WEATHER = ['rain', 'drought', 'heat', 'snow'] as const;

const NOWHERE: EventSink = { emit: () => {} };

/**
 * Lets the model's events through to where they go (the live bus, or the away journal during a
 * catch-up) and writes the chronicle's lines from them on the way (M2-07c, ADR-0043): so the
 * story is the same live and away, and an event is told once. It also counts the day's
 * hatchings, losses and foods for the daily row.
 */
export class ChronicleRecorder implements EventTap, EventSink {
  readonly #scribe: ChronicleScribe;
  readonly #feasts: readonly FoodKind[];
  #inner: EventSink = NOWHERE;
  #state: SimState | null = null;

  constructor(scribe: ChronicleScribe, feasts: readonly FoodKind[]) {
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
        watch.hatched++;
        return;
      case 'AntDeparted':
        watch.departed++;
        if (event.familiar) this.#farewell(state, event.antId, event.cause, event.favourite);
        return;
      case 'WeatherChanged':
      case 'CloudburstOver':
        this.#sky(state, event);
        return;
      case 'FoodEaten':
        if (event.kind !== 'water') watch.foods++;
        if (this.#feasts.includes(event.kind)) {
          this.#scribe.writeOnce(state, 'feast', { param: event.kind });
        }
        return;
      case 'HuntEnded':
        if (event.outcome === 'killed' && event.prey) {
          this.#scribe.writeOnce(state, 'hunt', { param: event.prey });
        }
        return;
      case 'SpiderLeft':
        this.#scribe.write(state, 'spider', spiderStory(event));
        return;
      case 'AphidsFound':
        this.#scribe.writeOnce(state, 'aphids');
        return;
      case 'WinterBegan':
      case 'WinterEnded':
        this.#winter(state, event);
        return;
      default:
        return;
    }
  }

  /** A known ant's end; a favourite's tells how many days it lived (M2-07d). */
  #farewell(state: SimState, antId: number, cause: string, favourite: boolean): void {
    const memory = state.colony?.departed.byId(antId);
    const name = memory ? { name: memory.name } : {};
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
  if (driven) return { param: 'driven' };
  return { param: caught === 0 ? 'none' : killed ? 'caught' : 'scared', count: caught };
}
