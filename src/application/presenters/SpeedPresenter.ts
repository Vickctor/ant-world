import type { NeedKind } from '@domain/colony/needKinds';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { SimulationPort } from '../SimulationPort';
import type { ChamberSuggestionViewModel } from './ChamberSuggestionPresenter';
import type { DecisionNoteViewModel } from './DecisionNotePresenter';
import type { GaugesViewModel } from './GaugesPresenter';
import { Presenter } from './Presenter';

/** Why the game slowed itself down to its normal speed. */
export type SlowReason =
  | 'gauge'
  | 'note'
  | 'room'
  | 'dug'
  | 'famine'
  | 'hunt'
  | 'spider'
  | 'storm'
  | 'feast'
  | 'web'
  | 'ambush'
  | 'bird';

export interface SpeedViewModel {
  readonly paused: boolean;
  readonly speed: LoopSpeed;
  /** Why the game has just slowed down; null once told, or once the player sets a speed. */
  readonly slowed: SlowReason | null;
  /** The garden's time, to the minute. */
  readonly gardenMs: number;
}

/** The numbers of slowing down (content/balance/hud.ts). */
export interface SlowDownRules {
  /** The reason is told this long (real ms). */
  readonly toldMs: number;
  /** A death of hunger slows the game once, and again after this long without one (garden ms). */
  readonly famineOverMs: number;
}

/** What the game slows down for, as the other presenters tell it. */
export interface SlowDownSources {
  readonly gauges: { getSnapshot(): GaugesViewModel };
  readonly notes: { getSnapshot(): DecisionNoteViewModel };
  readonly suggestion: { getSnapshot(): ChamberSuggestionViewModel };
}

/** The part of the loop the player sets. */
export type SpeedLoop = Pick<GameLoop, 'paused' | 'speed' | 'setPaused' | 'setSpeed'>;

/**
 * The game's speed on the HUD (MS-01, ADR-0061): pause and three speeds. When something wants
 * the player (a gauge turns urgent, the journal asks, a marked place is dug, the colony is
 * short of room, the first ant starves, a hunt comes to blows, the spider,
 * a hungry bird or a cloudburst comes, a feast falls), the game slows to its normal speed and says why. Each is news once, whatever the speed was then. The speed is not saved: a game starts at 1×.
 */
export class SpeedPresenter extends Presenter<SpeedViewModel> {
  readonly #port: SimulationPort;
  readonly #loop: SpeedLoop;
  readonly #sources: SlowDownSources;
  readonly #rules: SlowDownRules;
  readonly #urgent = new Set<NeedKind>();
  #note: number | null = null;
  #suggested: string | null = null;
  #starvedAt = Number.NEGATIVE_INFINITY;
  /** Told by an event since the last refresh. */
  #pending: SlowReason | null = null;
  #slowed: { readonly reason: SlowReason; readonly at: number } | null = null;

  constructor(
    port: SimulationPort,
    loop: SpeedLoop,
    sources: SlowDownSources,
    rules: SlowDownRules,
  ) {
    super({ paused: loop.paused, speed: loop.speed, slowed: null, gardenMs: 0 });
    this.#port = port;
    this.#loop = loop;
    this.#sources = sources;
    this.#rules = rules;
    this.listen(
      port.on('DigMarkDone', () => {
        this.#pending ??= 'dug';
      }),
      port.on('EntranceDug', () => {
        this.#pending ??= 'dug';
      }),
      port.on('HuntBegan', () => {
        this.#pending ??= 'hunt';
      }),
      port.on('SpiderCame', () => {
        this.#pending ??= 'spider';
      }),
      port.on('BirdComing', () => {
        this.#pending = 'bird';
      }),
      port.on('WebSpun', () => {
        this.#pending ??= 'web';
      }),
      port.on('AmbushFound', () => {
        this.#pending ??= 'ambush';
      }),
      port.on('FeastFallen', () => {
        this.#pending ??= 'feast';
      }),
      port.on('CloudburstComing', () => {
        this.#pending = 'storm';
      }),
      port.on('AntDeparted', ({ cause }) => {
        if (cause === 'hunger') this.#starved();
      }),
    );
  }

  togglePause(): void {
    this.#loop.setPaused(!this.#loop.paused);
    this.refresh();
  }

  /** Plays on at `speed`, also from a pause. */
  setSpeed(speed: LoopSpeed): void {
    this.#slowed = null;
    if (this.#loop.paused) this.#loop.setPaused(false);
    this.#loop.setSpeed(speed);
    this.refresh();
  }

  protected compute(): SpeedViewModel {
    const loop = this.#loop;
    const { wallMs, worldMs } = this.#port.query({ type: 'Time' });
    const reason = this.#news();
    if (reason && loop.speed > 1) {
      loop.setSpeed(1);
      this.#slowed = { reason, at: wallMs };
    }
    if (this.#slowed && (loop.speed > 1 || wallMs - this.#slowed.at >= this.#rules.toldMs)) {
      this.#slowed = null;
    }
    return {
      paused: loop.paused,
      speed: loop.speed,
      slowed: this.#slowed?.reason ?? null,
      gardenMs: Math.floor(worldMs / MS_PER_MINUTE) * MS_PER_MINUTE,
    };
  }

  /** What is new since the last look, the gravest first; all of it counts as told. */
  #news(): SlowReason | null {
    const gauge = this.#gaugeNews();
    const note = this.#noteNews();
    const room = this.#roomNews();
    const pending = this.#pending;
    this.#pending = null;
    if (pending === 'famine' || pending === 'storm') return pending;
    if (gauge) return 'gauge';
    if (note) return 'note';
    return pending ?? (room ? 'room' : null);
  }

  #gaugeNews(): boolean {
    let news = false;
    for (const { kind, level } of this.#sources.gauges.getSnapshot().notes) {
      if (level !== 'urgent') this.#urgent.delete(kind);
      else if (!this.#urgent.has(kind)) {
        this.#urgent.add(kind);
        news = true;
      }
    }
    return news;
  }

  #noteNews(): boolean {
    const key = this.#sources.notes.getSnapshot().note?.key ?? null;
    const news = key !== null && key !== this.#note;
    this.#note = key;
    return news;
  }

  #roomNews(): boolean {
    const reason = this.#sources.suggestion.getSnapshot().suggestion?.reason ?? null;
    const news = reason !== null && reason !== this.#suggested;
    this.#suggested = reason;
    return news;
  }

  #starved(): void {
    const now = this.#port.query({ type: 'Time' }).worldMs;
    if (now - this.#starvedAt >= this.#rules.famineOverMs) this.#pending = 'famine';
    this.#starvedAt = now;
  }
}
