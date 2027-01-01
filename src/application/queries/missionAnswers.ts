import { MISSION_BALANCE, MISSION_BOOK } from '@content/missions/missionBook';
import {
  type MissionDefinition,
  type MissionId,
  type MissionReward,
  pointsUseful,
  rewardOf,
} from '@domain/missions/Mission';
import type { DoneMission, MissionLog } from '@domain/missions/MissionLog';
import type { ColonyProjects } from '@domain/projects/ColonyProjects';
import { UPGRADE_IDS } from '@domain/projects/Upgrade';
import { type ChainInfo, chainInfo } from './chainAnswers';

/** The mission open in a place, with how far it is. */
export interface OpenMission {
  readonly id: MissionId;
  readonly count: number;
  readonly goal: number;
  readonly reward: MissionReward;
  /** A mission timed in garden minutes: whether its time runs now; null for a counted one. */
  readonly running: boolean | null;
}

/** One place of the journal's missions page (MS-22a). */
export interface MissionPlaceInfo {
  readonly open: OpenMission | null;
  /** Whole minutes of garden time until an empty place gets a new mission; 0: as soon as one fits. */
  readonly waitMin: number;
}

export interface MissionsInfo {
  readonly places: readonly MissionPlaceInfo[];
  /** The latest done ones, oldest first. */
  readonly recent: readonly DoneMission[];
  readonly done: number;
  /** Done missions and great missions not seen yet. */
  readonly unseen: number;
  /** How many of the latest short ones in `recent` are new. */
  readonly freshRecent: number;
  /** The great missions (M10-07). */
  readonly chain: ChainInfo;
  /** Whole minutes of garden time until the next swap; 0: one is free now. */
  readonly swapMin: number;
  /** Upgrade points to spend. */
  readonly points: number;
  /** Whether an upgrade is left that a point can go into. */
  readonly pointsUseful: boolean;
}

const BOOK: ReadonlyMap<MissionId, MissionDefinition> = new Map(
  MISSION_BOOK.map((entry) => [entry.id, entry]),
);

/** The missions as the port answers them: the same object while nothing changed. */
export class MissionAnswers {
  #info: MissionsInfo | null = null;
  #key = '';

  info(log: MissionLog, projects: ColonyProjects, worldMs: number, workers = 0): MissionsInfo {
    const useful = pointsUseful(projects);
    const swapMin =
      log.swappedAt === null ? 0 : minutes(log.swappedAt + MISSION_BALANCE.swapMs - worldMs);
    const upgrades = UPGRADE_IDS.filter((id) => projects.level(id) > 0).length;
    const chain = chainInfo(log.chain, { workers, upgrades });
    let key = `${log.done}|${log.unseen}|${log.points}|${swapMin}|${useful}|${log.chainUnseen}`;
    for (const { id, count } of chain.open) key += `|${id}:${count}`;
    for (const { id, count, since, fromMs } of log.slots) {
      key += `|${id}:${count}:${since !== null}:${id === null ? minutes(fromMs - worldMs) : 0}`;
    }
    if (this.#info && key === this.#key) return this.#info;
    this.#key = key;
    this.#info = {
      places: log.slots.map(({ id, count, since, fromMs }) => ({
        open: id === null ? null : opened(id, { count, runs: since !== null }, projects),
        waitMin: id === null ? minutes(fromMs - worldMs) : 0,
      })),
      recent: [...log.recent],
      done: log.done,
      unseen: log.unseen + log.chainUnseen,
      freshRecent: log.unseen,
      chain,
      swapMin,
      points: log.points,
      pointsUseful: useful,
    };
    return this.#info;
  }
}

function opened(
  id: MissionId,
  { count, runs }: { readonly count: number; readonly runs: boolean },
  projects: ColonyProjects,
): OpenMission | null {
  const entry = BOOK.get(id);
  if (!entry) return null;
  const { goal, task } = entry;
  const running = task.by === 'squadsOut' || task.by === 'guard' ? runs : null;
  return { id, count, goal, running, reward: rewardOf(entry, projects, MISSION_BALANCE) };
}

const minutes = (ms: number) => Math.max(0, Math.ceil(ms / 60_000));
