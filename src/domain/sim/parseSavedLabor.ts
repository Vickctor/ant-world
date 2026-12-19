import { POSE_STATE_FLOATS } from '../agents/Locomotion';
import { AGENT_STATES, isCarryKind, STEPS, TASKS } from '../labor/AntAgents';
import type { SavedAgent, SavedLabor } from '../labor/ColonyLabor';
import type { JobData } from '../labor/JobBoard';
import type { SavedTrips, TripRecord } from '../labor/TripStats';
import { isJobKind, JOB_KINDS, type JobKind } from '../labor/WorkKind';
import type { SavedFineSlot } from '../world/FineForest';
import {
  finite,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
  uint32,
} from './saveFields';

/** Region ids fit the render snapshot's byte. */
const MAX_REGION = 255;

/** The save's work (M2-02b split): every ant's work state, the jobs and the trip times. */
export function parseLabor(raw: unknown): SavedLabor | null {
  if (raw === null) return null;
  const labor = record(raw, 'world.labor');
  const nextJobId = positiveInteger(labor.nextJobId, 'world.labor.nextJobId');
  const jobs = list(labor.jobs, 'world.labor.jobs').map((rawJob, j): JobData => {
    const path = `world.labor.jobs[${j}]`;
    const job = record(rawJob, path);
    const id = positiveInteger(job.id, `${path}.id`);
    if (id >= nextJobId) throw new SaveFormatError(`${path}.id`, 'must be below nextJobId');
    if (!isJobKind(job.kind)) throw new SaveFormatError(`${path}.kind`, 'unknown job kind');
    return {
      id,
      kind: job.kind,
      target: nonNegativeInteger(job.target, `${path}.target`),
      // A job may be left with no places (the aphids gone in winter): the model allows it.
      slots: nonNegativeInteger(job.slots, `${path}.slots`),
    };
  });
  if (new Set(jobs.map((job) => job.id)).size !== jobs.length) {
    throw new SaveFormatError('world.labor.jobs', 'job ids must be unique');
  }
  const trips = record(labor.trips, 'world.labor.trips');
  const savedTrips = {} as Record<JobKind, TripRecord>;
  for (const kind of JOB_KINDS) {
    const path = `world.labor.trips.${kind}`;
    const trip = record(trips[kind], path);
    savedTrips[kind] = {
      meanMs: nonNegative(trip.meanMs, `${path}.meanMs`),
      count: nonNegativeInteger(trip.count, `${path}.count`),
    };
  }
  const ants = list(labor.ants, 'world.labor.ants').map((rawAnt, a) =>
    parseAgent(rawAnt, `world.labor.ants[${a}]`),
  );
  if (new Set(ants.map((ant) => ant.id)).size !== ants.length) {
    throw new SaveFormatError('world.labor.ants', 'ant ids must be unique');
  }
  const fine = list(labor.fine, 'world.labor.fine').map((raw, k) => parseFineSlot(raw, k));
  return { nextJobId, jobs, trips: savedTrips as SavedTrips, ants, fine };
}

/** A fine grid's forest region (−1: none) and when an ant last used it (M7-02c2c2). */
function parseFineSlot(raw: unknown, k: number): SavedFineSlot {
  const path = `world.labor.fine[${k}]`;
  const slot = record(raw, path);
  const region = finite(slot.region, `${path}.region`);
  if (!Number.isInteger(region) || region < -1) {
    throw new SaveFormatError(`${path}.region`, 'must be a region index or -1');
  }
  return { region, usedMs: finite(slot.usedMs, `${path}.usedMs`) };
}

function parseAgent(raw: unknown, path: string): SavedAgent {
  const ant = record(raw, path);
  const pose = list(ant.pose, `${path}.pose`);
  if (pose.length !== POSE_STATE_FLOATS) {
    throw new SaveFormatError(`${path}.pose`, `must hold ${POSE_STATE_FLOATS} numbers`);
  }
  const goal = record(ant.goal, `${path}.goal`);
  const task = ant.task;
  if (!(TASKS as readonly unknown[]).includes(task)) {
    throw new SaveFormatError(`${path}.task`, 'unknown task');
  }
  const step = ant.step;
  if (!(STEPS as readonly unknown[]).includes(step)) {
    throw new SaveFormatError(`${path}.step`, 'unknown step');
  }
  const state = ant.state;
  if (!(AGENT_STATES as readonly unknown[]).includes(state)) {
    throw new SaveFormatError(`${path}.state`, 'unknown state');
  }
  const patrolLeft = nonNegativeInteger(ant.patrolLeft, `${path}.patrolLeft`);
  if (patrolLeft > 255) throw new SaveFormatError(`${path}.patrolLeft`, 'must be below 256');
  let load: SavedAgent['load'] = null;
  if (ant.load !== null) {
    const carried = record(ant.load, `${path}.load`);
    if (!isCarryKind(carried.kind)) {
      throw new SaveFormatError(`${path}.load.kind`, 'unknown load kind');
    }
    load = {
      kind: carried.kind,
      sugarMg: nonNegative(carried.sugarMg, `${path}.load.sugarMg`),
      proteinMg: nonNegative(carried.proteinMg, `${path}.load.proteinMg`),
      waterMg: nonNegative(carried.waterMg, `${path}.load.waterMg`),
      wasteMg: nonNegative(carried.wasteMg, `${path}.load.wasteMg`),
    };
  }
  return {
    id: positiveInteger(ant.id, `${path}.id`),
    region: regionId(ant.region, `${path}.region`),
    cell: nonNegativeInteger(ant.cell, `${path}.cell`),
    target: cellOrNone(ant.target, `${path}.target`),
    speed: nonNegative(ant.speed, `${path}.speed`),
    pose: pose.map((value, k) => finite(value, `${path}.pose[${k}]`)),
    goal: {
      region: regionId(goal.region, `${path}.goal.region`),
      cell: nonNegativeInteger(goal.cell, `${path}.goal.cell`),
      x: finite(goal.x, `${path}.goal.x`),
      z: finite(goal.z, `${path}.goal.z`),
      radiusMm: nonNegative(goal.radiusMm, `${path}.goal.radiusMm`),
      tieBreak: uint32(goal.tieBreak, `${path}.goal.tieBreak`),
    },
    task: task as SavedAgent['task'],
    step: step as SavedAgent['step'],
    state: state as SavedAgent['state'],
    timerMs: nonNegative(ant.timerMs, `${path}.timerMs`),
    job: ant.job === null ? null : positiveInteger(ant.job, `${path}.job`),
    item: ant.item === null ? null : nonNegativeInteger(ant.item, `${path}.item`),
    load,
    tripStartMs: nonNegative(ant.tripStartMs, `${path}.tripStartMs`),
    patrolLeft,
  };
}

/** A region: the garden, the nest, or a plant (M1-07); the game checks that it exists. */
function regionId(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0 || (raw as number) > MAX_REGION) {
    throw new SaveFormatError(path, 'must be a region');
  }
  return raw as number;
}

function cellOrNone(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < -1) {
    throw new SaveFormatError(path, 'must be a cell, or -1');
  }
  return raw as number;
}
