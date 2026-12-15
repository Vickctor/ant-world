import type { DomainEvent, EventSink } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';
import type { FoodKind } from '../world/FoodItem';
import type { ChronicleScribe } from './ChronicleScribe';

/** The weathers whose start is a line of the chronicle. */
const TOLD_WEATHER = ['rain', 'drought', 'heat'] as const;

const NOWHERE: EventSink = { emit: () => {} };

/**
 * Lets the model's events through to where they go (the live bus, or the away journal during a
 * catch-up) and writes the chronicle's lines from them on the way (M2-07c, ADR-0043): so the
 * story is the same live and away, and an event is told once. It also counts the day's
 * hatchings, losses and foods for the daily row.
 */
export class ChronicleRecorder implements EventSink {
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
        if (event.familiar) this.#farewell(state, event.antId, event.cause);
        return;
      case 'WeatherChanged':
        for (const kind of TOLD_WEATHER)
          if (event.kind === kind) this.#scribe.writeOnce(state, kind);
        return;
      case 'FoodEaten':
        if (event.kind !== 'water') watch.foods++;
        if (this.#feasts.includes(event.kind)) {
          this.#scribe.writeOnce(state, 'feast', { param: event.kind });
        }
        return;
      case 'AphidsFound':
        this.#scribe.writeOnce(state, 'aphids');
        return;
      default:
        return;
    }
  }

  #farewell(state: SimState, antId: number, cause: string): void {
    const name = state.colony?.departed.byId(antId)?.name;
    this.#scribe.write(state, 'farewell', {
      antId,
      param: cause,
      ...(name === undefined ? {} : { name }),
    });
  }
}
