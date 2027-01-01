import {
  ANT_CLIP_BITE,
  ANT_CLIP_STRUGGLE,
  REGION_SURFACE,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@application/SnapshotBuffer';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';

/** Most pieces moving at once; the others lie still. */
export const MAX_STIRRED = 6;
/** Only what is this near the camera moves (mm): from farther nobody would see it. */
const NEAR_MM = 320;
/** How often it looks who tears at what (s), and how near the piece's edge she stands (mm). */
const LOOK_S = 0.25;
const BESIDE_MM = 3;
/** A light piece is pulled so far (mm) and tipped so much (radians), by one ant at a time. */
const TUG = { mm: 0.32, tip: 0.07, everyS: 0.85, shakeHz: 3.4 } as const;
/** A piece reaching so far from its middle (mm) still counts as light; the larger move less. */
const LIGHT_MM = 3;
/** One moving less than this share of a light one does is left lying. */
const LEAST = 0.15;
/** A piece nobody tears at any more settles for this long (s). */
const SETTLE_S = 0.6;
/** An insect just killed jerks this long (s), ever weaker: rolls (radians), hops (mm). */
const THROES = { lastS: 5, fadeS: 1.9, everyS: 0.55, roll: 0.24, hopMm: 0.3 } as const;
/** A new piece lying this near (mm) where an insect struggled so lately (s) is that insect. */
const KILLED = { nearMm: 3, withinS: 3.5 } as const;

/** A piece of food that may move: where it lies and how far it reaches from there (mm). */
export interface StirrablePiece {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly reachMm: number;
}

/** How far a piece is off its place now: moved (mm), turned and tipped (radians). */
export interface Stirred {
  readonly id: number;
  dx: number;
  dy: number;
  dz: number;
  yaw: number;
  /** About the garden's own x and z axes. */
  tipX: number;
  tipZ: number;
}

interface Motion extends Stirred {
  piece: StirrablePiece;
  /** The places of the ants tearing at it: x, z each. */
  pullers: number[];
  /** Since the last one let go, and since its death (s); a piece never alive: infinite. */
  idleS: number;
  deadS: number;
  tugS: number;
  tug: number;
}

/**
 * The life in the food the ants work at (M8-26): a piece they tear at gives a little towards one
 * of them after the other, and an insect just killed jerks for a few seconds. Only the picture:
 * read off the ants' and the insects' snapshots, never the model.
 */
export class FoodStir {
  #pieces: readonly StirrablePiece[] = [];
  readonly #known = new Set<number>();
  #begun = false;
  readonly #motions: Motion[] = [];
  /** Where insects struggled lately: x, z and when (s). */
  #struggles: { x: number; z: number; at: number }[] = [];
  #nowS = 0;
  #lookS = 0;

  /** The pieces that move now. */
  get stirred(): readonly Stirred[] {
    return this.#motions;
  }

  has(id: number): boolean {
    return this.#motions.some((motion) => motion.id === id);
  }

  /** The garden's food, whenever it changes. */
  setPieces(pieces: readonly StirrablePiece[]): void {
    this.#pieces = pieces;
    for (const piece of pieces) {
      if (!this.#known.has(piece.id) && this.#begun && this.#killedAt(piece)) {
        this.#start(piece).deadS = 0;
      }
      const motion = this.#motions.find(({ id }) => id === piece.id);
      if (motion) motion.piece = piece;
    }
    this.#begun = true;
    this.#known.clear();
    for (const { id } of pieces) this.#known.add(id);
    this.#drop((motion) => !this.#known.has(motion.id));
  }

  /** Per frame; true when another set of pieces moves than before. */
  update(
    dt: number,
    ants: RenderSnapshot,
    prey: RenderSnapshot | null,
    eye: { readonly x: number; readonly y: number; readonly z: number },
  ): boolean {
    this.#nowS += dt;
    this.#lookS -= dt;
    let changed = false;
    if (this.#lookS <= 0) {
      this.#lookS = LOOK_S;
      if (prey) this.#watchPrey(prey);
      changed = this.#look(ants, eye);
    }
    for (const motion of this.#motions) move(motion, dt);
    return this.#drop(isOver) || changed;
  }

  /** Everything lies still again (the player's calm setting); true when something moved. */
  still(): boolean {
    return this.#drop(() => true);
  }

  #watchPrey({ antCount, antVisual, antPose }: RenderSnapshot): void {
    this.#struggles = this.#struggles.filter(({ at }) => this.#nowS - at < KILLED.withinS);
    for (let i = 0; i < antCount; i++) {
      const v = i * SNAPSHOT_VISUAL_BYTES;
      if (antVisual[v] !== REGION_SURFACE || antVisual[v + 2] !== ANT_CLIP_STRUGGLE) continue;
      const p = i * SNAPSHOT_POSE_FLOATS;
      this.#struggles.push({ x: antPose[p] ?? 0, z: antPose[p + 2] ?? 0, at: this.#nowS });
    }
  }

  #killedAt({ x, z }: StirrablePiece): boolean {
    return this.#struggles.some((spot) => Math.hypot(spot.x - x, spot.z - z) < KILLED.nearMm);
  }

  /** Who tears at what now, near the camera. */
  #look(ants: RenderSnapshot, eye: { x: number; y: number; z: number }): boolean {
    for (const motion of this.#motions) motion.pullers.length = 0;
    let changed = false;
    const near = this.#pieces.filter(
      (one) => lightness(one) >= LEAST && Math.hypot(one.x - eye.x, eye.y, one.z - eye.z) < NEAR_MM,
    );
    if (near.length === 0) return false;
    for (let i = 0; i < ants.antCount; i++) {
      const v = i * SNAPSHOT_VISUAL_BYTES;
      if (ants.antVisual[v] !== REGION_SURFACE || ants.antVisual[v + 2] !== ANT_CLIP_BITE) continue;
      const x = ants.antPose[i * SNAPSHOT_POSE_FLOATS] ?? 0;
      const z = ants.antPose[i * SNAPSHOT_POSE_FLOATS + 2] ?? 0;
      const piece = near.find((one) => Math.hypot(one.x - x, one.z - z) < one.reachMm + BESIDE_MM);
      if (!piece) continue;
      let motion = this.#motions.find(({ id }) => id === piece.id);
      if (!motion && this.#motions.length < MAX_STIRRED) {
        motion = this.#start(piece);
        changed = true;
      }
      motion?.pullers.push(x, z);
    }
    return changed;
  }

  #start(piece: StirrablePiece): Motion {
    const motion: Motion = {
      ...{ id: piece.id, piece, pullers: [], idleS: 0, deadS: Number.POSITIVE_INFINITY },
      ...{ tugS: 0, tug: 0, dx: 0, dy: 0, dz: 0, yaw: 0, tipX: 0, tipZ: 0 },
    };
    this.#motions.push(motion);
    return motion;
  }

  #drop(over: (motion: Motion) => boolean): boolean {
    let dropped = false;
    for (let k = this.#motions.length - 1; k >= 0; k--) {
      const motion = this.#motions[k];
      if (!motion || !over(motion)) continue;
      this.#motions.splice(k, 1);
      dropped = true;
    }
    return dropped;
  }
}

const isOver = ({ idleS, deadS }: Motion): boolean => idleS > SETTLE_S && !(deadS < THROES.lastS);

/** 1 for a light piece, less for the larger ones: their weight grows with their size. */
function lightness({ reachMm }: StirrablePiece): number {
  return Math.min(1, (LIGHT_MM / Math.max(reachMm, 1e-3)) ** 1.5);
}

/** Moves one piece on by `dt` seconds. */
function move(motion: Motion, dt: number): void {
  const { pullers, piece } = motion;
  const pulled = pullers.length > 0;
  motion.idleS = pulled ? 0 : motion.idleS + dt;
  motion.deadS += dt;
  motion.tugS += dt;
  if (motion.tugS >= TUG.everyS) {
    motion.tugS %= TUG.everyS;
    motion.tug++;
  }
  // One ant after the other, each from another side than the last.
  const n = pullers.length / 2;
  const who = pulled ? (motion.tug * (n > 2 ? 2 : 1) + (motion.id % n)) % n : 0;
  const x = (pullers[who * 2] ?? piece.x) - piece.x;
  const z = (pullers[who * 2 + 1] ?? piece.z) - piece.z;
  const away = Math.hypot(x, z) || 1;
  const pull = pulled ? Math.sin((Math.PI * motion.tugS) / TUG.everyS) ** 2 * lightness(piece) : 0;
  const shake = pull * 0.35 * Math.sin(2 * Math.PI * TUG.shakeHz * motion.tugS);
  motion.dx = (TUG.mm * (x * pull - z * shake)) / away;
  motion.dz = (TUG.mm * (z * pull + x * shake)) / away;
  motion.dy = 0;
  motion.yaw = 0.12 * shake;
  motion.tipX = (TUG.tip * pull * z) / away;
  motion.tipZ = (-TUG.tip * pull * x) / away;
  if (motion.deadS < THROES.lastS) jerk(motion);
}

/** The last jerks of an insect just killed, on top of the ants' tugs. */
function jerk(motion: Motion): void {
  const { deadS } = motion;
  const beat = Math.floor(deadS / THROES.everyS);
  const into = (deadS % THROES.everyS) / THROES.everyS;
  // Quick up, slower down, now to one side, now to the other.
  const force = Math.sin(Math.PI * Math.sqrt(into)) ** 2 * Math.exp(-deadS / THROES.fadeS);
  const side = beat % 2 === 0 ? 1 : -1;
  motion.dy += THROES.hopMm * force;
  motion.yaw += 0.5 * THROES.roll * force * side;
  motion.tipX += THROES.roll * force * side;
  motion.tipZ += 0.6 * THROES.roll * force * (beat % 3 === 0 ? -1 : 1);
}
