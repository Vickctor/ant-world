import { smoothstep } from '../shapes/noise';
import type { AnimalRig } from './AnimalRig';
import type { AnimalShape } from './AnimalView';

/** What one that sits by the ants does now; times in seconds. */
export interface SitterPose {
  /** The clock its small movements run on. */
  s: number;
  /** Since it last struck; Infinity where it has not. */
  strikeS: number;
  /** How far before it that ant was (mm). */
  reachMm: number;
  /** How far it has gone on the way it now goes (mm), and whether it is on its way at all. */
  goneMm: number;
  goes: boolean;
  /** Its seat's slope: the breast up by this (rad). */
  slope: number;
}

/** How one that sits by the ants moves (MV-05). */
export interface SitterMoves {
  readonly shape: AnimalShape;
  /** It comes from, and goes, so far (mm), in so long (s). */
  readonly travel: { readonly mm: number; readonly s: number };
  lay(rig: AnimalRig, pose: SitterPose): void;
  /** How far over the ground its feet are after so many mm of its way. */
  liftAt(goneMm: number): number;
  /** How much of the way to the ant its whole body goes, `strikeS` after it struck: 0 … 1. */
  dartAt(strikeS: number): number;
}

/** What one that passes through does now. */
export interface RoamerPose {
  /** The clock its small movements run on (s); it stands while the game does. */
  s: number;
  readonly deed: { search: number; sit: number };
  /** How fast it goes, 0 … 1, and how far it has gone (mm). */
  pace: number;
  goneMm: number;
}

/** How one that passes through moves (MV-05). */
export interface RoamerMoves {
  readonly shape: AnimalShape;
  lay(rig: AnimalRig, pose: RoamerPose): void;
  liftAt(pose: RoamerPose): number;
}

/** 0 before `from`, 1 between, 0 again after `to`; it rises and falls in `over`. */
export function during(at: number, from: number, to: number, over: number): number {
  return smoothstep(from, from + over, at) * (1 - smoothstep(to - over, to, at));
}

/** How shut the eyes are at `s`: a short blink about every `everyS`. */
export function blinkAt(s: number, everyS: number): number {
  const at = s % everyS;
  return during(at, 0, 0.26, 0.09);
}

/** Lays an eye's lid: 0 open … 1 shut. */
export function layLids(rig: AnimalRig, first: number, shut: number): void {
  for (let k = 0; k < 2; k++) rig.bone(first + k).scale.set(1, Math.max(0.001, shut), 1);
}
