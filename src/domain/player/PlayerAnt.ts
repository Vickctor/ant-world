import type { Locomotion } from '../agents/Locomotion';
import { carryOver, turned } from './vectors';

/** Why the player is no longer in an ant: let go of her, or she died, was hurt, or time leapt. */
export type PlayerEnd = 'left' | 'died' | 'hurt' | 'away';

/** Which way the player walks her: ahead or back, right or left. */
export type SteerStep = -1 | 0 | 1;

/** What she can do or does where she stands (M9-04). */
export type PlayerDeed = 'none' | 'bite' | 'drink' | 'milk' | 'store';

/** The scent she lays on her way home (M9-05): `full`: the colony has no room for one more. */
export type PlayerScent = 'none' | 'ready' | 'laying' | 'full';

/** How her last fight went (M9-06). */
export type PlayerFought = 'none' | 'killed' | 'escaped' | 'drivenOff';

/** Floats of a frame: position (mm), up, and north, the direction `yaw` turns from. */
export const PLAYER_FRAME_FLOATS = 9;
const UP = 3;
const NORTH = 6;

/**
 * The ant the player is in (M9-02, ADR-0124): who she is, where the player steers her, and her
 * last two frames for the view, which runs at the base step, apart from the crowd's snapshot. Not
 * saved: a loaded ant minds her own business again, with her load.
 *
 * Her heading is `yaw` about her up, from a north the walk carries along from the ground onto a
 * stalk or a wall; so the player's hand and the model never disagree on which way is ahead.
 */
export class PlayerAnt {
  #id: number | null = null;
  #end: PlayerEnd | null = null;
  /** Her own mind has let go of her (`AgentLabor`); she moves from then on. */
  held = false;
  yaw = 0;
  ahead: SteerStep = 0;
  side: SteerStep = 0;
  run = false;
  /** She walked in the last step. */
  walking = false;
  /** Her pace now (mm/s). */
  mmPerS = 0;
  /** What the player's key would have her do here; what she is doing. */
  offer: PlayerDeed = 'none';
  #doing: PlayerDeed = 'none';
  /** The aphids by her have no honeydew now: she drums them for some. */
  dry = false;
  /** The key was pressed since her last look round. */
  asked = false;
  /** The insect before her or in her grip (its id; −1: none), and whether she holds it. */
  foe = -1;
  gripping = false;
  /** What the ants of the squads with her count for against it. */
  allied = 0;
  fought: PlayerFought = 'none';
  /** Her own trail, the key for it, and where she has laid it (x, z, … mm; `PlayerTrail`). */
  trail: PlayerScent = 'none';
  trailAsked = false;
  dripped: readonly number[] = [];
  /** How many times faster the trail under her feet makes her. */
  boost = 1;
  /** How long her work takes in all, and still (ms). */
  deedMs = 0;
  leftMs = 0;
  /** Counts her steps, and the times she was put somewhere at once. */
  steps = 0;
  readonly before = new Float32Array(PLAYER_FRAME_FLOATS);
  readonly now = new Float32Array(PLAYER_FRAME_FLOATS);
  readonly #stood = new Float32Array(PLAYER_FRAME_FLOATS);

  /** Her id, or null: the player is in no ant. */
  get id(): number | null {
    return this.#id;
  }

  /** Why the last ride ended; null while one goes on, or before the first. */
  get ended(): PlayerEnd | null {
    return this.#end;
  }

  get doing(): PlayerDeed {
    return this.#doing;
  }

  /** She sets to work for `ms`. */
  start(deed: PlayerDeed, ms: number): void {
    this.#doing = deed;
    this.deedMs = ms;
    this.leftMs = ms;
  }

  /** Her work is done, or given up. */
  drop(): void {
    this.start('none', 0);
  }

  take(id: number): void {
    this.#id = id;
    this.#end = null;
    this.held = false;
    this.steps = 0;
    this.yaw = 0;
    this.mmPerS = 0;
    this.walking = false;
    this.offer = 'none';
    this.asked = false;
    this.foe = -1;
    this.gripping = false;
    this.fought = 'none';
    this.trail = 'none';
    this.trailAsked = false;
    this.dripped = [];
    this.boost = 1;
    this.drop();
    this.stop();
  }

  /** The player is out of her; she goes on by herself. */
  end(why: PlayerEnd): void {
    if (this.#id === null) return;
    this.#id = null;
    this.#end = why;
    this.held = false;
  }

  stop(): void {
    this.ahead = 0;
    this.side = 0;
    this.run = false;
  }

  /** Her first frame, from where ant slot `i` stands: her north is where she looks. */
  begin(moves: Locomotion, i: number): void {
    moves.readStand(i, this.now);
    this.before.set(this.now);
    this.steps = 1;
  }

  /** Before a step: this frame is the last one now. */
  shift(): void {
    this.before.set(this.now);
    this.steps++;
  }

  /** Her up has turned from the last frame's: north turns with it. */
  carryNorth(): void {
    carryOver(this.now, NORTH, this.before, UP, this.now, UP);
  }

  /** She went through the entrance: the frame before lies in another world. */
  arrive(): void {
    this.before.set(this.now);
  }

  /** The direction `angle` radians to the left of her north, into `out`. */
  direction(angle: number, out: Float32Array): void {
    turned(this.now, NORTH, this.now, UP, angle, out, 0);
  }

  /** Puts slot `i` where she is, her head where the player looks. */
  stand(moves: Locomotion, i: number, region: number, cell: number): void {
    this.#stood.set(this.now);
    turned(this.now, NORTH, this.now, UP, this.yaw, this.#stood, NORTH);
    moves.stand(i, region, cell, this.#stood);
  }
}
