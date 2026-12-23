import type { Unsubscribe } from '@domain/core/EventBus';
import type { AntTouched, TouchDeed, TouchKind } from '../antTouch';
import type { PlayerInfo, SmellInfo, SteerStep } from '../playerInfo';
import type { AudioCue } from '../ports/AudioPort';
import type { SimulationPort } from '../SimulationPort';
import type { SelectionController } from './SelectionController';

const PLAYER_QUERY = { type: 'Player' } as const;
const SMELLS_QUERY = { type: 'Smells' } as const;
/** The heading goes to the model in steps of this (radians): finer than she can turn. */
const YAW_STEP = 0.002;

/**
 * The player in an ant (M9-02, ADR-0124): getting into the picked one, out of her, and steering.
 * The model is the truth of whether there is one; this only asks. The game runs at its own speed
 * while there is.
 */
export class AntModeController {
  readonly #port: SimulationPort;
  readonly #selection: SelectionController;
  readonly #playOn: () => void;
  readonly #listeners = new Set<() => void>();
  #yaw = 0;
  #ahead: SteerStep = 0;
  #side: SteerStep = 0;
  #run = false;
  #waiting = false;
  #sniffing = false;
  #touch: AntTouched | null = null;
  #touches = 0;
  readonly #hearers = new Set<(cue: AudioCue) => void>();
  /**
   * Which way the entrance is, or with a load in the nest the stores, from where she looks
   * (radians, to the right): the HUD's arrow.
   */
  homeBearing = 0;
  /** How far it is (mm). */
  homeMm = 0;
  /**
   * Which way she looks on her map (radians, clockwise from its top): from above on the ground,
   * in the nest as the slice is seen from its front.
   */
  mapHeading = 0;

  /** `playOn`: takes the game back to its normal speed, from a pause too. */
  constructor(port: SimulationPort, selection: SelectionController, playOn: () => void) {
    this.#port = port;
    this.#selection = selection;
    this.#playOn = playOn;
  }

  /** The ant the player is in; null where there is no colony. */
  get player(): PlayerInfo | null {
    return this.#port.query(PLAYER_QUERY);
  }

  /** The mouse was lent elsewhere (another window): she stands until the player clicks. */
  get waiting(): boolean {
    return this.#waiting;
  }

  set waiting(waiting: boolean) {
    if (this.#waiting === waiting) return;
    this.#waiting = waiting;
    this.#changed();
  }

  /** The nose key is held (M9-04). */
  get sniffing(): boolean {
    return this.#sniffing;
  }

  set sniffing(sniffing: boolean) {
    if (this.#sniffing === sniffing) return;
    this.#sniffing = sniffing;
    this.#changed();
  }

  /** What her antennae or jaws met last (M9-08), and how many times they met something. */
  get touch(): AntTouched | null {
    return this.#touch;
  }

  get touches(): number {
    return this.#touches;
  }

  /** The view tells what she met. */
  readonly touched = (kind: TouchKind, deed: TouchDeed): void => {
    this.#touches++;
    for (const hear of this.#hearers) hear(cueOf(kind, deed));
    this.#touch = { kind, deed };
    this.#changed();
  };

  /** Calls back with the sound of each touch. */
  readonly onSound = (hear: (cue: AudioCue) => void): Unsubscribe => {
    this.#hearers.add(hear);
    return () => {
      this.#hearers.delete(hear);
    };
  };

  /** What she smells now. */
  smells(): readonly SmellInfo[] {
    return this.#port.query(SMELLS_QUERY);
  }

  /** Does what she can where she stands: takes food, milks, puts it away, fights. */
  act(): void {
    const { offer = 'none', foe = null } = this.player ?? {};
    if (offer !== 'none' || foe) this.#port.send({ type: 'AntAct' });
  }

  /**
   * A bite as she goes (M9-08): at food or an insect it is her work and her fight as well; what
   * she grips she does not let go of by it.
   */
  bite(): void {
    const { offer = 'none', doing = 'none', foe = null } = this.player ?? {};
    if ((offer === 'bite' && doing === 'none') || (foe && !foe.held)) this.act();
  }

  /** Begins to lay a trail home where she can (M9-05), or gives it up. */
  scent(): void {
    const trail = this.player?.trail;
    if (trail === 'ready' || trail === 'laying') this.#port.send({ type: 'AntTrail' });
  }

  /** Into the picked ant. */
  take(): void {
    const id = this.#selection.selected;
    if (id === null) return;
    this.#playOn();
    this.#yaw = 0;
    this.#ahead = 0;
    this.#side = 0;
    this.#run = false;
    this.#waiting = false;
    this.#port.send({ type: 'TakeAnt', antId: id });
  }

  leave(): void {
    if (this.player?.antId == null) return;
    this.#port.send({ type: 'ReleaseAnt' });
  }

  /** The view shows her now: the card makes way. */
  entered(): void {
    this.#selection.clear();
    this.#changed();
  }

  /** The ride is over: her card opens again, or her memorial. */
  left(antId: number): void {
    this.#waiting = false;
    this.#sniffing = false;
    this.#selection.select(antId);
    this.#changed();
  }

  /** Where she looks and goes; tells the model only of a change. */
  steer(yaw: number, ahead: SteerStep, side: SteerStep, run: boolean): void {
    const heading = Math.round(yaw / YAW_STEP) * YAW_STEP;
    const same = this.#ahead === ahead && this.#side === side && this.#run === run;
    if (same && this.#yaw === heading) return;
    this.#yaw = heading;
    this.#ahead = ahead;
    this.#side = side;
    this.#run = run;
    this.#port.send({ type: 'SteerAnt', yaw: heading, ahead, side, run });
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}

const CRUNCHY: ReadonlySet<TouchKind> = new Set(['wood', 'leaf', 'stem', 'chip', 'soil', 'moss']);

function cueOf(kind: TouchKind, deed: TouchDeed): AudioCue {
  if (deed !== 'bitten') return 'tap';
  return CRUNCHY.has(kind) ? 'crunch' : 'snap';
}
