import { PREY_KINDS } from '@domain/prey/PreyBalance';
import {
  ANT_CLIP_DEAD,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
import { REGION_SURFACE } from '@domain/world/Region';
import type { CameraController } from '../controllers/CameraController';
import type { SightInfo } from '../gardenInfo';
import type { GroundsInfo } from '../groundsInfo';
import type { SimulationPort } from '../SimulationPort';
import type { SnapshotBuffer } from '../SnapshotBuffer';
import { Presenter } from './Presenter';

/** The forest the minimap shows (mm): its half side, the 2 m forest's, and the nest's mouth. */
export interface MinimapLayout {
  readonly halfMm: number;
  readonly innerHalfMm: number;
  readonly entranceX: number;
  readonly entranceZ: number;
}

/** A squad's place and its slot (its colour). */
export interface MinimapSquad {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
}

export interface MinimapViewModel extends MinimapLayout {
  /** False without the 20 m forest or a colony. */
  readonly available: boolean;
  /** Regions along a side, and by region, row by row: 0 unseen, 1 seen a while ago, 2 now. */
  readonly side: number;
  readonly levels: Uint8Array;
  /** Pairs of x, z (mm): the ants out of the nest, the food seen, the insects seen. */
  readonly ants: readonly number[];
  readonly food: readonly number[];
  readonly insects: readonly number[];
  /** The spider where it was seen, or null. */
  readonly spider: { readonly x: number; readonly z: number } | null;
  /** The web across the ants' way (M7-06), or null. */
  readonly web: { readonly x: number; readonly z: number } | null;
  /** Those known to lie in wait for the ants (MV-04). */
  readonly ambushes: readonly { readonly x: number; readonly z: number }[];
  /** The known passages of the special areas (M7-07). */
  readonly passages: readonly { readonly x: number; readonly z: number }[];
  /** The known foraging areas (MJ-01): their middles, side and richness, and the chosen one. */
  readonly grounds: GroundsInfo | null;
  readonly squads: readonly MinimapSquad[];
  readonly posts: readonly { readonly x: number; readonly z: number }[];
  /** Where the camera looks, or null without a 3D view. */
  readonly camera: { readonly x: number; readonly z: number } | null;
}

const SIGHT = { type: 'Sight' } as const;
const FOOD = { type: 'Food' } as const;
const SQUADS = { type: 'Squads' } as const;
const SPIDER = PREY_KINDS.indexOf('spider');
const LEVEL_NOW = 2;
const LEVEL_PAST = 1;

/** The sources of the minimap: the model's answers and the two render snapshots. */
export interface MinimapSources {
  readonly port: SimulationPort;
  readonly ants: SnapshotBuffer;
  readonly prey: SnapshotBuffer;
  readonly camera: CameraController;
}

/**
 * The minimap over the 20 m forest (M7-02d, ADR-0104): what the colony has explored, its ants out
 * of the nest, the food and the insects seen, the squads and the guard posts, and where the camera
 * looks. Refreshed with the other presenters (4 Hz).
 */
export class MinimapPresenter extends Presenter<MinimapViewModel> {
  readonly #sources: MinimapSources;
  readonly #layout: MinimapLayout;
  #levels = new Uint8Array(0);
  #sightVersion = -1;

  constructor(sources: MinimapSources, layout: MinimapLayout) {
    super({ ...layout, ...EMPTY });
    this.#sources = sources;
    this.#layout = layout;
  }

  protected compute(): MinimapViewModel {
    const { port, ants, prey, camera } = this.#sources;
    const sight = port.query(SIGHT);
    const squads = port.query(SQUADS);
    if (!sight?.far || !squads) return { ...this.#layout, ...EMPTY };
    const insects: number[] = [];
    const spider = surfacePoints(prey, insects, SPIDER);
    const focus = camera.focus;
    const web = port.query({ type: 'Web' });
    return {
      ...this.#layout,
      available: true,
      side: sight.far.side,
      levels: this.#levelsOf(sight),
      ants: points(ants),
      food: (port.query(FOOD)?.items ?? []).flatMap(({ x, z }) => [x, z]),
      insects,
      spider,
      web: web && { x: web.x, z: web.z },
      ambushes: (port.query({ type: 'Beasts' })?.ambushes ?? []).filter(({ known }) => known),
      passages: (port.query({ type: 'Wilds' }) ?? []).flatMap((w) => (w.found ? [w.passage] : [])),
      grounds: port.query({ type: 'Grounds' }),
      squads: squads.squads.map(({ slot, x, z }) => ({ slot, x, z })),
      posts: squads.posts.map(({ x, z }) => ({ x, z })),
      camera: focus ? { x: focus.focusX, z: focus.focusZ } : null,
    };
  }

  /**
   * The far regions' levels; the 2 m forest's regions take its own finer sight: seen now where most
   * of it is clear, else seen a while ago (the colony's home is never unknown).
   */
  #levelsOf(sight: SightInfo): Uint8Array {
    const far = sight.far;
    if (!far || sight.version === this.#sightVersion) return this.#levels;
    this.#sightVersion = sight.version;
    const levels = new Uint8Array(far.levels);
    const { halfMm, innerHalfMm } = this.#layout;
    const regionMm = (2 * halfMm) / far.side;
    const first = Math.round((halfMm - innerHalfMm) / regionMm);
    const across = Math.round((2 * innerHalfMm) / regionMm);
    const squares = Math.max(1, Math.floor(sight.side / across));
    for (let j = 0; j < across; j++) {
      for (let i = 0; i < across; i++) {
        const clear = meanOf(sight.clear, sight.side, i * squares, j * squares, squares);
        levels[(first + j) * far.side + first + i] = clear >= 0.5 ? LEVEL_NOW : LEVEL_PAST;
      }
    }
    this.#levels = levels;
    return levels;
  }
}

const EMPTY = {
  available: false,
  side: 0,
  levels: new Uint8Array(0),
  ants: [],
  food: [],
  insects: [],
  spider: null,
  web: null,
  ambushes: [],
  passages: [],
  grounds: null,
  squads: [],
  posts: [],
  camera: null,
} as const satisfies Omit<MinimapViewModel, keyof MinimapLayout>;

/** The living ants on the ground (not the dead), as x, z pairs. */
function points(buffer: SnapshotBuffer): number[] {
  const out: number[] = [];
  surfacePoints(buffer, out, -1);
  return out;
}

/**
 * The snapshot's slots on the ground into `out` as x, z pairs, the dead left out; one with the
 * caste byte `apart` is not among them but returned on its own.
 */
function surfacePoints(
  buffer: SnapshotBuffer,
  out: number[],
  apart: number,
): { x: number; z: number } | null {
  const { antCount, antPose, antVisual } = buffer.current;
  let alone: { x: number; z: number } | null = null;
  for (let slot = 0; slot < antCount; slot++) {
    const v = slot * SNAPSHOT_VISUAL_BYTES;
    if (antVisual[v] !== REGION_SURFACE || antVisual[v + 2] === ANT_CLIP_DEAD) continue;
    const x = antPose[slot * SNAPSHOT_POSE_FLOATS] ?? 0;
    const z = antPose[slot * SNAPSHOT_POSE_FLOATS + 2] ?? 0;
    if (antVisual[v + 1] === apart) alone = { x, z };
    else out.push(x, z);
  }
  return alone;
}

/** The mean of the `size × size` squares from (col, row). */
function meanOf(field: Float32Array, side: number, col: number, row: number, size: number): number {
  let sum = 0;
  for (let j = row; j < row + size; j++) {
    for (let i = col; i < col + size; i++) sum += field[j * side + i] ?? 0;
  }
  return sum / Math.max(1, size * size);
}
