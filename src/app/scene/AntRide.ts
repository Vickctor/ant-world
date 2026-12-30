import type { AntModeController } from '@application/controllers/AntModeController';
import type { PlayerDeed, PlayerInfo, SteerStep } from '@application/playerInfo';
import {
  ANT_CLIP_BITE,
  ANT_CLIP_DRINK,
  ANT_CLIP_FEED,
  ANT_CLIP_TEND,
} from '@application/SnapshotBuffer';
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
/** How she looks at work, from behind. */
const CLIPS: Partial<Record<PlayerDeed, number>> = {
  bite: ANT_CLIP_BITE,
  drink: ANT_CLIP_DRINK,
  milk: ANT_CLIP_TEND,
  store: ANT_CLIP_FEED,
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
  #drops = 0;
  #lastDrop = 0;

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
    this.#eye.told = this.#sources.controller.touched;
    this.#sources.controller.entered();
  }

  #getOut(id: number): void {
    this.#showScent([]);
    this.#antId = null;
    this.#listen(false);
    this.#eye.close();
    this.#eye.onEscape = this.#eye.close;
    this.#sources.controller.left(id);
  }

  #go(info: PlayerInfo, dt: number): void {
    const { controller, blend } = this.#sources;
    const { rig } = this.#eye;
    const inNest = info.region === REGION_NEST;
    const held = info.foe?.held ?? false;
    this.#eye.busy = held ? ANT_CLIP_FEED : (CLIPS[info.doing] ?? null);
    this.#eye.loaded = info.load !== null;
    rig.tugged = held && !this.#sources.calm();
    const view = inNest ? 'slice' : 'garden';
    this.#eye.enter(view, this.#antId ?? -1);
    if (!inNest) this.#eye.standOn(info.now[0] ?? 0, info.now[2] ?? 0);
    rig.follow(info.before, info.now, blend(), dt, !inNest);
    this.#point(info, view);
    this.#showScent(info.dripped);
    this.#eye.nose.update(dt, controller.sniffing, inNest, () => controller.smells());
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

  /** The drops she has left, shown anew only when there is one more. */
  #showScent(points: readonly number[]): void {
    const last = points.at(-1) ?? 0;
    if (points.length === this.#drops && last === this.#lastDrop) return;
    this.#drops = points.length;
    this.#lastDrop = last;
    this.#eye.showScent(points.length < 4 ? null : points);
  }

  /** The HUD's arrow: to the entrance, or to the stores with a load for them. */
  #point({ store }: PlayerInfo, view: SceneView): void {
    const { controller, entrance } = this.#sources;
    const { rig } = this.#eye;
    const [x, y, z] = store ?? entrance[view];
    const { origin } = rig;
    const at = store ? ([x + origin.x, y + origin.y, z + origin.z] as const) : entrance[view];
    controller.homeBearing = rig.bearingOf(...at);
    controller.homeMm = rig.distanceTo(...at);
    controller.mapHeading = rig.mapHeading(view === 'slice');
  }

  readonly #leave = (): void => this.#sources.controller.leave();

  #listen(on: boolean): void {
    const change = on ? 'addEventListener' : 'removeEventListener';
    window[change]('keydown', this.#onDown as EventListener, true);
    window[change]('keyup', this.#onUp as EventListener, true);
    window[change]('blur', this.#onBlur);
    window[change]('mousedown', this.#onPress as EventListener);
    window[change]('mouseup', this.#onPress as EventListener);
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
    if (event.code === 'KeyE' && !event.repeat) this.#sources.controller.act();
    if (event.code === 'Space' && !event.repeat) this.#bite();
    if (event.code === 'KeyF') this.#eye.feeling = true;
    if (event.code === 'KeyR' && !event.repeat) this.#sources.controller.scent();
    if (event.code === 'KeyQ') this.#sources.controller.sniffing = true;
    event.stopPropagation();
    event.preventDefault();
  };

  readonly #onUp = (event: KeyboardEvent): void => {
    this.#run = event.shiftKey;
    this.#held.delete(event.code);
    if (event.code === 'KeyF') this.#eye.feeling = false;
    if (event.code === 'KeyQ') this.#sources.controller.sniffing = false;
  };

  /** With the mouse lent to her: left bites, right feels (M9-08). */
  readonly #onPress = (event: MouseEvent): void => {
    const down = event.type === 'mousedown';
    if (event.button === 2) this.#eye.feeling = down && this.#locked;
    else if (event.button === 0 && down && this.#locked) this.#bite();
  };

  #bite(): void {
    this.#eye.bite();
    this.#sources.controller.bite();
  }

  readonly #onBlur = (): void => {
    this.#held.clear();
    this.#run = false;
    this.#eye.feeling = false;
    this.#sources.controller.sniffing = false;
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
