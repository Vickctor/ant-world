import { ANT_CLIP_CARRY_WALK, ANT_CLIP_WALK, ANT_CLIPS } from '@application/SnapshotBuffer';
import type { AntClip } from '@domain/sim/RenderSnapshot';
import type { ClipRange } from './antRig';

/**
 * The clip drawn for one a model lacks: the placeholder ant has only `idle` and `walk`
 * (docs/ASSETS.md "Klipek"), so it walks with a load as without, and stands to feed, tend or
 * doze; only the queen's model can lay (M2-01). A body (M2-03) lies as a dozing ant where the
 * model has no `dead` clip; only the caterpillar rolls up (MS-08), and only the
 * worker has clips for eating outside (M8-19) and for fighting, only the prey struggles (M8-26).
 */
const STAND_INS: Readonly<Record<AntClip, AntClip>> = {
  idle: 'idle',
  walk: 'walk',
  carry_walk: 'walk',
  feed: 'idle',
  tend: 'idle',
  rest: 'idle',
  lay: 'idle',
  dead: 'rest',
  curl: 'rest',
  bite: 'feed',
  drink: 'tend',
  fight: 'feed',
  struggle: 'idle',
};

/**
 * The bone table's range of every clip the model asks for, by its code (ANT_CLIPS order).
 * `walk` and `idle` are required; any other a model lacks borrows its stand-in's.
 */
export function crowdClips(available: Readonly<Partial<Record<string, ClipRange>>>): ClipRange[] {
  const { walk, idle } = available;
  if (!walk || !idle) throw new Error('the walk and idle clips are required');
  return ANT_CLIPS.map((name) => available[name] ?? available[STAND_INS[name]] ?? idle);
}

/** Whether clip `code` advances with the distance walked rather than with time. */
export function isStepping(code: number): boolean {
  return code === ANT_CLIP_WALK || code === ANT_CLIP_CARRY_WALK;
}
