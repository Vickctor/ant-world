import type { SimulationPort } from '../SimulationPort';
import { Controller } from './Controller';

/** The numbers of drawing a trail (content/balance/directives.ts). */
export interface TrailPen {
  /** The shortest trail (mm) and the most points a line may have. */
  readonly shortestMm: number;
  readonly mostDrawn: number;
  /** The nest entrance: every trail starts there (mm). */
  readonly entrance: { readonly x: number; readonly z: number };
}

/** The pointer has to move this far for another point of the line (mm). */
const POINT_EVERY_MM = 4;

/**
 * Drawing the player's pheromone trails (MS-06, ADR-0070): armed, a drag across the garden
 * draws a line, joined to the nest entrance; letting go sends it, and the free ants lay it. The
 * line being drawn is the player's view; only drawing and clearing are commands.
 */
export class TrailController extends Controller {
  readonly #port: SimulationPort;
  readonly #pen: TrailPen;
  #armed = false;
  /** The line so far, from the entrance: x, z, x, z …; null while none is drawn. */
  #draft: number[] | null = null;
  #lengthMm = 0;

  constructor(port: SimulationPort, pen: TrailPen) {
    super();
    this.#port = port;
    this.#pen = pen;
  }

  /** The next drag on the garden draws a trail. */
  get armed(): boolean {
    return this.#armed;
  }

  get draft(): readonly number[] | null {
    return this.#draft;
  }

  arm(): void {
    if (this.#armed) return;
    this.#armed = true;
    this.changed();
  }

  putAway(): void {
    if (!this.#armed) return;
    this.#armed = false;
    this.#draft = null;
    this.changed();
  }

  /** A press at (x, z): begins the line when the tool is armed. */
  begin(x: number, z: number): boolean {
    if (!this.#armed) return false;
    const { entrance } = this.#pen;
    this.#draft = [entrance.x, entrance.z];
    this.#lengthMm = 0;
    this.drag(x, z);
    return true;
  }

  drag(x: number, z: number): void {
    const draft = this.#draft;
    if (!draft || draft.length >= 2 * this.#pen.mostDrawn) return;
    const [lastX = 0, lastZ = 0] = draft.slice(-2);
    const step = Math.hypot(x - lastX, z - lastZ);
    if (step < POINT_EVERY_MM) return;
    draft.push(x, z);
    this.#lengthMm += step;
  }

  /** The press was not meant for the pen (a second finger, M8-16): it stays armed. */
  drop(): void {
    this.#draft = null;
  }

  /** The press ended: the line is sent; one too short to be a trail is thrown away. */
  finish(): void {
    const draft = this.#draft;
    if (!draft) return;
    this.#draft = null;
    if (this.#lengthMm < this.#pen.shortestMm) return;
    this.#port.send({ type: 'DrawTrail', points: draft.slice(2) });
    this.putAway();
  }

  /** The diggers build a roof over trail `slot` (M8-02). */
  cover(slot: number): void {
    this.#port.send({ type: 'CoverTrail', slot });
  }

  clear(slot: number): void {
    this.#port.send({ type: 'ClearTrail', slot });
  }
}
