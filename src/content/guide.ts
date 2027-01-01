/**
 * The guided introduction (M11-01, ADR-0184): the journal's notes for a new player, in order.
 * A track is how the game starts: in summer with a small colony, with a queen alone, or in the
 * rest of the year with a colony that gathers for the winter, winters or wakes.
 */
export const GUIDE_TRACKS = {
  summer: [
    ...(['welcome', 'nest', 'ant', 'forest', 'food', 'crew', 'stores', 'dig'] as const),
    ...(['speed', 'danger', 'points', 'journal', 'ready'] as const),
  ],
  founding: [
    ...(['foundingWelcome', 'nest', 'queen', 'speed', 'firstWorkers', 'forest', 'food'] as const),
    ...(['crew', 'stores', 'danger', 'points', 'journal', 'ready'] as const),
  ],
  autumn: [
    ...(['autumnWelcome', 'nest', 'ant', 'forest', 'food', 'crew', 'autumnStores'] as const),
    ...(['dig', 'speed', 'danger', 'points', 'journal', 'autumnReady'] as const),
  ],
  winter: [
    ...(['winterWelcome', 'nest', 'ant', 'winterStores', 'ration', 'speed'] as const),
    ...(['points', 'journal', 'winterReady'] as const),
  ],
  spring: [
    ...(['springWelcome', 'nest', 'ant', 'forest', 'aphids', 'food', 'crew', 'stores'] as const),
    ...(['dig', 'speed', 'danger', 'points', 'journal', 'ready'] as const),
  ],
} as const;

export type GuideTrack = keyof typeof GUIDE_TRACKS;
export type GuideNoteId = (typeof GUIDE_TRACKS)[GuideTrack][number];

/**
 * What a note asks the player to try; `null`: it is only read. The note tells when it is done,
 * and never waits for it: every note can be turned over.
 */
export const GUIDE_TASKS = {
  welcome: null,
  foundingWelcome: null,
  autumnWelcome: null,
  winterWelcome: null,
  springWelcome: null,
  nest: 'seeNest',
  ant: 'pickAnt',
  queen: 'openQueen',
  firstWorkers: 'hatch',
  forest: 'seeForest',
  aphids: null,
  food: 'gather',
  crew: 'assign',
  stores: 'openMeter',
  autumnStores: 'openMeter',
  winterStores: 'openMeter',
  ration: 'openWork',
  dig: 'dig',
  speed: 'changeSpeed',
  danger: null,
  points: 'openUpgrades',
  journal: 'openJournal',
  ready: null,
  autumnReady: null,
  winterReady: null,
} as const satisfies Record<GuideNoteId, string | null>;

export type GuideTask = NonNullable<(typeof GUIDE_TASKS)[GuideNoteId]>;

export function isGuideTrack(value: unknown): value is GuideTrack {
  return typeof value === 'string' && Object.hasOwn(GUIDE_TRACKS, value);
}
