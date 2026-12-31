import type { Unsubscribe } from '@domain/core/EventBus';
import type { AudioCue } from '../ports/AudioPort';
import type { CameraController } from './CameraController';
import { Controller } from './Controller';

/** What can come by that is worth a look (MV-01), and how near the camera goes to it (mm). */
const NEAR_MM = { robin: 320, hedgehog: 620, squirrel: 640, toad: 330, lizard: 330 } as const;
export type SightingKind = keyof typeof NEAR_MM;

/** Called with the way to it from the middle of the view: right and down, 1 at the view's edge. */
export type EdgeListener = (right: number, down: number, visible: boolean) => void;

/** Finds one of the small animals of `kind` that is about now, or null (MV-03). */
export type SmallLifeFinder = (
  kind: string,
) => { readonly x: number; readonly z: number; readonly nearMm: number } | null;

/**
 * The animal that has come to the clearing (MV-01, ADR-0170): the scene tells what it is, where,
 * and which way it is when out of sight; the mark at the screen's edge follows that and brings
 * the camera there on a click. The sounds it makes go through here too. The player's view, not
 * model state.
 */
export class SightingController extends Controller {
  readonly #camera: Pick<CameraController, 'lookAt'>;
  readonly #hearers = new Set<(cue: AudioCue) => void>();
  #kind: SightingKind | null = null;
  #danger = false;
  #x = 0;
  #z = 0;
  #edge: EdgeListener | null = null;
  /** The scene's, for the debug panel. */
  smallLife: SmallLifeFinder | null = null;

  constructor(camera: Pick<CameraController, 'lookAt'>) {
    super();
    this.#camera = camera;
  }

  /** What is there now, or null. */
  get kind(): SightingKind | null {
    return this.#kind;
  }

  /** Whether it is after the ants (MV-02). */
  get danger(): boolean {
    return this.#danger;
  }

  show(kind: SightingKind | null, danger = false): void {
    if (kind === this.#kind && danger === this.#danger) return;
    this.#kind = kind;
    this.#danger = danger;
    this.changed();
  }

  /** Where it is on the ground (mm). */
  moveTo(x: number, z: number): void {
    this.#x = x;
    this.#z = z;
  }

  /** Which way it is out of the view; every frame. */
  readonly point: EdgeListener = (right, down, visible) => this.#edge?.(right, down, visible);

  attachEdge(listener: EdgeListener): Unsubscribe {
    this.#edge = listener;
    return () => {
      if (this.#edge === listener) this.#edge = null;
    };
  }

  /** The player wants to see it. */
  look(): void {
    if (this.#kind) this.#camera.lookAt(this.#x, this.#z, NEAR_MM[this.#kind]);
  }

  /** Takes the camera to a small animal of `kind`; false with none about now (MV-03). */
  lookForSmall(kind: string): boolean {
    const spot = this.smallLife?.(kind) ?? null;
    if (spot) this.#camera.lookAt(spot.x, spot.z, spot.nearMm);
    return spot !== null;
  }

  /** It makes a sound. */
  sound(cue: AudioCue): void {
    for (const hear of this.#hearers) hear(cue);
  }

  readonly onSound = (hear: (cue: AudioCue) => void): Unsubscribe => {
    this.#hearers.add(hear);
    return () => {
      this.#hearers.delete(hear);
    };
  };
}
