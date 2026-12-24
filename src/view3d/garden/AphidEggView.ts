import { APHID_SEAT_FLOATS, type AphidsInfo } from '@application/SimulationPort';
import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import {
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from '../gfx/three';

/** An aphid's winter egg: about 0.6 mm long, shiny black (Aphis fabae); a tiny low-poly ball. */
const EGG_RADIUS_MM = 0.3;
const EGG_COLOR = 0x15120f;
/** The most eggs one plant shows: its aphid seats, at most. */
const MAX_EGGS = 240;
/** Eggs differ a little in size. */
const SIZE_SPREAD = 0.2;

/**
 * The aphids' winter eggs on the garden's plants (M4-02b, ADR-0081): tiny black dots where the
 * aphids sat, one per whole egg, on plants the colony knows of. One draw call, baked again only
 * when the aphids change.
 */
export class AphidEggView {
  readonly object: Mesh;
  readonly #egg = new IcosahedronGeometry(EGG_RADIUS_MM, 0);
  readonly #placements = new Float32Array(MAX_EGGS * COPY_FLOATS);
  #version = -1;
  /** Which plants' eggs the mesh shows, and how many of each. */
  #shown = '';
  #count = 0;

  constructor() {
    const material = new MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0 });
    material.color = new Color(EGG_COLOR);
    this.object = new Mesh(new BufferGeometry(), material);
    this.object.name = 'AphidEggs';
    this.object.visible = false;
  }

  /** Eggs drawn now. */
  get count(): number {
    return this.object.visible ? this.#count : 0;
  }

  /** Shows the eggs; does nothing while the same ones are seen. */
  sync(aphids: AphidsInfo | null): void {
    const version = aphids?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    const colonies = aphids?.colonies.filter((c) => c.known && c.seen && c.eggs > 0) ?? [];
    const shown = colonies.map(({ plant, eggs }) => `${plant}:${eggs}`).join();
    if (shown === this.#shown) return;
    this.#shown = shown;
    let n = 0;
    for (const colony of colonies) {
      const seats = Math.floor(colony.seats.length / APHID_SEAT_FLOATS);
      for (let k = 0; k < Math.min(colony.eggs, seats) && n < MAX_EGGS; k++, n++) {
        this.#place(n, colony.seats, k);
      }
    }
    this.#count = n;
    this.object.geometry.dispose();
    this.object.geometry =
      n > 0 ? bakeCopies(this.#egg, this.#placements, n) : new BufferGeometry();
    this.object.visible = n > 0;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#egg.dispose();
    (this.object.material as MeshStandardNodeMaterial).dispose();
  }

  /** Egg `n` at aphid seat `k`, stretched a little along the stalk. */
  #place(n: number, seats: Float32Array, k: number): void {
    const s = k * APHID_SEAT_FLOATS;
    const p = n * COPY_FLOATS;
    this.#placements[p] = seats[s] ?? 0;
    this.#placements[p + 1] = seats[s + 1] ?? 0;
    this.#placements[p + 2] = seats[s + 2] ?? 0;
    this.#placements[p + 3] = copyHash(n, 3) * Math.PI * 2;
    this.#placements[p + 4] = 1 + SIZE_SPREAD * (2 * copyHash(n, 4) - 1);
  }
}
