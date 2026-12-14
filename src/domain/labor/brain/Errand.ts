import type { BrainContext } from './BrainContext';

/**
 * One task's part of the colony's minds (M2-02b): the steps it carries out (`STEP_*` of
 * AntAgents), what happens on the way, on arrival and when the work is done. `NpcBrain` looks
 * the errand up by the ant's step, so a new task is a new errand, not another branch in the
 * brain.
 */
export interface Errand {
  /** The steps it carries out; each step belongs to one errand. */
  readonly steps: readonly number[];
  /** One tick of walking `step`, `budget` mm at most; returns 1 when the ant walked. */
  walk(i: number, step: number, budget: number, ctx: BrainContext): number;
  /** Arrived where `step` led. */
  arrive(i: number, step: number, ctx: BrainContext): void;
  /** No way to where `step` leads. */
  blocked(i: number, step: number, ctx: BrainContext): void;
  /** While working at `step`: turns to what it works at. */
  face(i: number, step: number, ctx: BrainContext): void;
  /** The work of `step` is done. */
  finish(i: number, step: number, ctx: BrainContext): void;
}
