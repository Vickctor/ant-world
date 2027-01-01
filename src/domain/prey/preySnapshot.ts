import {
  ANT_CLIP_CURL,
  ANT_CLIP_IDLE,
  ANT_CLIP_STRUGGLE,
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
  type RenderSnapshotSink,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '../sim/RenderSnapshot';
import { shownRegion } from '../world/Region';
import type { Prey } from './Prey';
import { curls, PREY_KINDS } from './PreyBalance';
import type { PreyHerd } from './PreyHerd';

/**
 * Publishes the insects (MS-08) in a render snapshot of their own, laid out like the ants', so
 * the same crowd renderer draws them: the caste byte holds the kind (its place in PREY_KINDS).
 * `shows`: whether the player sees it (MS-04).
 */
export function writePreySnapshot(
  sink: RenderSnapshotSink,
  herd: PreyHerd,
  tick: number,
  simMs: number,
  shows: (prey: Prey) => boolean = () => true,
): void {
  const snapshot = sink.beginWrite();
  const { moves, route } = herd;
  snapshot.tick = tick;
  snapshot.simMs = simMs;
  // An insect keeps its slot for its whole stay, so the view can follow it; empty ones: no region.
  snapshot.antCount = moves.capacity;
  for (let slot = 0; slot < moves.capacity; slot++) {
    snapshot.antVisual[slot * SNAPSHOT_VISUAL_BYTES] = NOWHERE;
  }
  for (const prey of herd.items) {
    if (!shows(prey)) continue;
    const { slot } = prey;
    const v = slot * SNAPSHOT_VISUAL_BYTES;
    snapshot.antId[slot] = prey.id;
    snapshot.antGen[slot] = route.generation[slot] ?? 0;
    moves.writePose(slot, snapshot.antPose, slot * SNAPSHOT_POSE_FLOATS);
    snapshot.antVisual[v] = shownRegion(moves.region[slot] ?? 0);
    snapshot.antVisual[v + 1] = PREY_KINDS.indexOf(prey.kind);
    snapshot.antVisual[v + 2] = clipOf(prey, simMs);
    snapshot.antVisual[v + 3] = 0;
    snapshot.antCrop[slot] = 0;
  }
  sink.endWrite();
}

/** A region byte no view draws. */
const NOWHERE = 255;

/** A held insect struggles in bouts, one in so long (ms)… */
const BOUT_MS = 3_200;
/** …for this share of it when worn out, and when whole. */
const BOUT_SHARE = { spent: 0.35, whole: 0.9 } as const;

function clipOf(prey: Prey, simMs: number): number {
  if (prey.walking) return ANT_CLIP_WALK;
  if (prey.held && struggles(prey, simMs)) return ANT_CLIP_STRUGGLE;
  if (curls(prey.kind) && (prey.held || simMs < prey.startledUntil)) return ANT_CLIP_CURL;
  return prey.eating ? ANT_CLIP_TEND : ANT_CLIP_IDLE;
}

/** Whether the ants' hold on it finds it struggling now (M8-26): the weaker it is, the seldomer. */
function struggles({ id, vigour }: Prey, simMs: number): boolean {
  const { spent, whole } = BOUT_SHARE;
  const into = ((simMs + (id % 7) * 450) % BOUT_MS) / BOUT_MS;
  return into < spent + (whole - spent) * vigour;
}
