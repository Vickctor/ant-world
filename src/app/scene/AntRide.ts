import type { AntModeController } from '@application/controllers/AntModeController';
import type { PlayerInfo, SteerStep } from '@application/playerInfo';
import { REGION_NEST } from '@domain/world/Region';
import type { SceneView } from '@view3d/scene/ViewSwitcher';
import type { AntEye } from './AntEye';

/** What the ride reads and steers by. */
export interface AntRideSources {
  readonly controller: AntModeController;
  /** How far the loop is between its last two steps, 0 … 1. */
  readonly blend: () => number;
  /** The player's "less motion" setting. */
  readonly calm: () => boolean;
  /** Where the entrance is seen from the forest and from the nest (world mm). */
  readonly entrance: Readonly<Record<SceneView, readonly [number, number, number]>>;
}

/** The keys that walk her: ahead and to the right. */
const KEYS: Readonly<Record<string, readonly [ahead: number, side: number]>> = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyD: [0, 1],
  ArrowRight: [0, 1],
  KeyA: [0, -1],
  ArrowLeft: [0, -1],
};
/** After the mouse's lock is gone, the page still has the focus this much later (ms): Escape. */
const FOCUS_CHECK_MS = 60;

/**
 * The player's ride in an ant (M9-02, ADR-0124): once the model says there is one, it opens the
 * eye, moves it where the model walks her, and sends her where the keys and the mouse say. Escape
 * lets her go; with the window left she stands, and a click goes on.
 */
export class AntRide {
  readonly #eye: AntEye;
  readonly #sources: AntRideSources;
  readonly #held = new Set<string>();
  #antId: number | null = null;
  #locked = false;
  #run = false;

  constructor(eye: AntEye, sources: AntRideSources) {
    this.#eye = eye;
    this.#sources = sources;
  }

  /** Each frame, before the scene is updated. */
  frame(dt: number): void {
    const info = this.#sources.controller.player;
    const id = info && info.steps > 0 ? info.antId : null;
    if (id !== this.#antId) {
      if (this.#antId !== null) this.#getOut(this.#antId);
      if (id !== null) this.#getIn(id);
    }
    if (info && id !== null) this.#go(info, dt);
  }

  /** A click on the scene; whether the ride took it. */
  tap(): boolean {
    if (this.#antId === null) return this.#eye.open;
    this.#sources.controller.waiting = false;
    this.#eye.takeMouse();
    return true;
  }

  dispose(): void {
    if (this.#antId !== null) this.#listen(false);
  }

  #getIn(id: number): void {
    this.#antId = id;
    this.#eye.close();
    this.#eye.calm = this.#sources.calm();
    this.#eye.rig.look(0, 0);
    this.#eye.onEscape = this.#leave;
    this.#listen(true);
    this.#sources.controller.entered();
  }

  #getOut(id: number): void {
    this.#antId = null;
    this.#listen(false);
    this.#eye.close();
    this.#eye.onEscape = this.#eye.close;
    this.#sources.controller.left(id);
  }

  #go(info: PlayerInfo, dt: number): void {
    const { controller, blend, entrance } = this.#sources;
    const { rig } = this.#eye;
    const inNest = info.region === REGION_NEST;
    const view = inNest ? 'slice' : 'garden';
    this.#eye.enter(view, this.#antId ?? -1);
    rig.follow(info.before, info.now, blend(), dt, !inNest);
    controller.homeBearing = rig.bearingOf(...entrance[view]);
    controller.homeMm = rig.distanceTo(...entrance[view]);
    let ahead = 0;
    let side = 0;
    for (const code of this.#held) {
      const [forward, right] = KEYS[code] ?? [0, 0];
      ahead += forward;
      side += right;
    }
    const step = (n: number) => Math.sign(n) as SteerStep;
    controller.steer(rig.angles.yaw, step(ahead), step(side), this.#run);
  }

  readonly #leave = (): void => this.#sources.controller.leave();

  #listen(on: boolean): void {
    const change = on ? 'addEventListener' : 'removeEventListener';
    window[change]('keydown', this.#onDown as EventListener, true);
    window[change]('keyup', this.#onUp as EventListener, true);
    window[change]('blur', this.#onBlur);
    document[change]('pointerlockchange', this.#onLock);
    document[change]('visibilitychange', this.#onHidden);
    this.#held.clear();
    this.#run = false;
    this.#locked = false;
  }

  /** The page's own shortcuts sleep while she has the keys. */
  readonly #onDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    this.#run = event.shiftKey;
    if (event.code === 'Escape') return;
    if (event.code in KEYS) this.#held.add(event.code);
    event.stopPropagation();
    event.preventDefault();
  };

  readonly #onUp = (event: KeyboardEvent): void => {
    this.#run = event.shiftKey;
    this.#held.delete(event.code);
  };

  readonly #onBlur = (): void => {
    this.#held.clear();
    this.#run = false;
    this.#sources.controller.waiting = true;
  };

  /** The browser took the mouse back: for Escape, or because the window was left. */
  readonly #onLock = (): void => {
    const locked = document.pointerLockElement !== null;
    if (locked) this.#sources.controller.waiting = false;
    else if (this.#locked) {
      setTimeout(() => {
        if (this.#antId !== null && document.hasFocus() && !document.pointerLockElement) {
          this.#leave();
        }
      }, FOCUS_CHECK_MS);
    }
    this.#locked = locked;
  };

  readonly #onHidden = (): void => {
    if (document.visibilityState === 'hidden') this.#leave();
  };
}
