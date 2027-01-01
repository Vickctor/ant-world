import { AUDIO_BALANCE } from '@content/balance/audio';
import type { DomainEventType } from '@domain/core/DomainEvent';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { Rng } from '@domain/core/Rng';
import type { ViewController } from '../controllers/ViewController';
import type { AudioCue, AudioPort, AudioVolumes } from '../ports/AudioPort';
import type { WallClock } from '../ports/WallClock';
import type { Refreshable } from '../presenters/ViewModelSource';
import type { SimulationPort } from '../SimulationPort';
import { ambienceMix } from './ambienceMix';
import { MelodyWriter } from './MelodyWriter';

const M = AUDIO_BALANCE.melody;

/** Which of the model's events have a sound (M5-01; the owner chose danger and success). */
export const CUE_OF: Partial<Record<DomainEventType, AudioCue>> = {
  SpiderCame: 'danger',
  CloudburstComing: 'danger',
  WebSpun: 'danger',
  AmbushFound: 'danger',
  SpiderStruck: 'danger',
  BirdComing: 'danger',
  BirdStruck: 'danger',
  WildOpened: 'success',
  WildStruck: 'danger',
  GuardsFought: 'danger',
  HuntBegan: 'danger',
  BroodDrowned: 'danger',
  DigMarkDone: 'success',
  ChamberTurned: 'success',
  EntranceDug: 'success',
  ObservationMade: 'success',
  StampEarned: 'success',
  FoodFound: 'success',
  FeastFallen: 'success',
  UpgradeDone: 'success',
};

/** What the director needs besides the port. */
export interface AudioDirectorParts {
  readonly audio: AudioPort;
  readonly views: ViewController;
  readonly volumes: () => AudioVolumes;
  readonly clock: WallClock;
  readonly rng: Rng;
  /** What the scene itself sounds of: the player's ant (M9-08), the bird (MV-01). */
  readonly heard?: readonly ((hear: (cue: AudioCue) => void) => Unsubscribe)[];
}

const WEATHER = { type: 'Weather' } as const;
const DAY = { type: 'Day' } as const;
const SEASON = { type: 'Season' } as const;

/**
 * The game's sound director (M5-01, ADR-0084; docs/ARCHITECTURE.md "Hang"). It listens to the
 * event bus for the danger and success sounds, keeping each kind apart by real time so 20× does
 * not rattle; a few times a second it sets the garden's sound from the weather, the hour, the
 * view and the camera, passes on the volumes, and keeps soft music going phrase by phrase.
 */
export class AudioDirector implements Refreshable {
  readonly #port: SimulationPort;
  readonly #parts: AudioDirectorParts;
  readonly #writer: MelodyWriter;
  readonly #stops: Unsubscribe[] = [];
  readonly #lastCue: Record<AudioCue, number> = {
    ...{ danger: -Infinity, success: -Infinity },
    ...{ tap: -Infinity, snap: -Infinity, crunch: -Infinity },
    ...{ wings: -Infinity, peck: -Infinity, robin: -Infinity },
    ...{ rustle: -Infinity, snuffle: -Infinity },
  };
  #volumes: AudioVolumes | null = null;
  #nextMelodyMs: number | null = null;

  constructor(port: SimulationPort, parts: AudioDirectorParts) {
    this.#port = port;
    this.#parts = parts;
    this.#writer = new MelodyWriter(parts.rng.fork('melody'));
    for (const [type, cue] of Object.entries(CUE_OF) as [DomainEventType, AudioCue][]) {
      this.#stops.push(port.on(type, () => this.#cue(cue)));
    }
    for (const listen of parts.heard ?? []) this.#stops.push(listen((cue) => this.#cue(cue)));
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  refresh(): void {
    const audio = this.#parts.audio;
    this.#applyVolumes();
    if (!audio.ready) return;
    audio.setAmbience(this.#mix());
    this.#music();
  }

  #cue(cue: AudioCue): void {
    const now = this.#parts.clock.monotonicMs();
    if (now - this.#lastCue[cue] < AUDIO_BALANCE.cueGapMs[cue]) return;
    this.#lastCue[cue] = now;
    this.#parts.audio.play(cue);
  }

  #applyVolumes(): void {
    const next = this.#parts.volumes();
    const last = this.#volumes;
    if (last?.music === next.music && last.effects === next.effects && last.muted === next.muted) {
      return;
    }
    this.#volumes = next;
    this.#parts.audio.setVolumes(next);
  }

  #mix(): ReturnType<typeof ambienceMix> {
    const port = this.#port;
    const day = port.query(DAY);
    const views = this.#parts.views.views;
    return ambienceMix({
      weather: port.query(WEATHER)?.kind ?? null,
      minuteOfDay: day?.minuteOfDay ?? 720,
      sunriseMin: day?.sunriseMin ?? 360,
      nightness: day?.nightness ?? 0,
      airC: port.query(SEASON)?.airC ?? 20,
      view: views?.active ?? 'garden',
      closeness: views?.closeness ?? 0,
    });
  }

  /** The next phrase when the last one and its rest are over (ADR-0087); the first soon. */
  #music(): void {
    const now = this.#parts.clock.monotonicMs();
    if (this.#nextMelodyMs === null) {
      this.#nextMelodyMs = now + M.firstMs;
      return;
    }
    if (now < this.#nextMelodyMs) return;
    const night = (this.#port.query(DAY)?.nightness ?? 0) > 0.5;
    const season = this.#port.query(SEASON)?.season ?? 'summer';
    const melody = this.#writer.write({ season, night });
    const rest = M.minRestMs + this.#parts.rng.float() * (M.maxRestMs - M.minRestMs);
    this.#nextMelodyMs = now + M.beats * melody.beatMs + rest;
    this.#parts.audio.playMelody(melody);
  }
}
