const MINUTE = 60_000;

/**
 * The short missions (MS-22a, ADR-0068): hunting, squad and defence goals, one of each open at
 * once. What each asks and gives is told in src/ui/i18n (huMissions). The goals and needs are
 * the game's own numbers: a hunt wants about a dozen free ants (HUNT_BALANCE), the spider three
 * dozen. Hunts and the spider give food to carry home, the steady work upgrade points.
 */
export const MISSION_BOOK = [
  {
    id: 'killCaterpillar',
    kind: 'hunt',
    task: { by: 'kills', prey: 'caterpillar', clean: false },
    goal: 1,
    needs: { workers: 20 },
    reward: { give: 'food', food: 'seeds' },
  },
  {
    id: 'killNymph',
    kind: 'hunt',
    task: { by: 'kills', prey: 'nymph', clean: false },
    goal: 1,
    needs: { workers: 20 },
    reward: { give: 'food', food: 'seeds' },
  },
  {
    id: 'killBeetle',
    kind: 'hunt',
    task: { by: 'kills', prey: 'beetle', clean: false },
    goal: 1,
    needs: { workers: 30 },
    reward: { give: 'food', food: 'bilberry' },
  },
  {
    id: 'killTwo',
    kind: 'hunt',
    task: { by: 'kills', prey: null, clean: false },
    goal: 2,
    needs: { workers: 30 },
    reward: { give: 'food', food: 'bilberry' },
  },
  {
    id: 'cleanKill',
    kind: 'hunt',
    task: { by: 'kills', prey: null, clean: true },
    goal: 1,
    needs: { workers: 30 },
    reward: { give: 'food', food: 'bilberry' },
  },
  {
    id: 'haulLoads',
    kind: 'squad',
    task: { by: 'loads' },
    goal: 15,
    needs: { workers: 12 },
    reward: { give: 'points', points: 1 },
  },
  {
    id: 'twoSquads',
    kind: 'squad',
    task: { by: 'squadsOut', squads: 2 },
    goal: 10,
    needs: { workers: 20 },
    reward: { give: 'points', points: 1 },
  },
  {
    id: 'longGuard',
    kind: 'squad',
    task: { by: 'guard', aphids: false },
    goal: 20,
    needs: { workers: 12 },
    reward: { give: 'points', points: 1 },
  },
  {
    id: 'driveLarva',
    kind: 'defence',
    task: { by: 'chased', prey: 'larva' },
    goal: 1,
    needs: { workers: 20, aphids: true },
    reward: { give: 'points', points: 1 },
  },
  {
    id: 'driveSpider',
    kind: 'defence',
    task: { by: 'spider', end: 'driven' },
    goal: 1,
    needs: { workers: 60 },
    reward: { give: 'food', food: 'wildApple' },
  },
  {
    id: 'safeVisit',
    kind: 'defence',
    task: { by: 'spider', end: 'empty' },
    goal: 1,
    needs: { workers: 12 },
    reward: { give: 'food', food: 'seeds' },
  },
  {
    id: 'guardAphids',
    kind: 'defence',
    task: { by: 'guard', aphids: true },
    goal: 15,
    needs: { workers: 12, aphids: true },
    reward: { give: 'points', points: 1 },
  },
] as const;

/** The refill and the swap are the owner's choices (ADR-0068), the point's worth an estimate. */
export const MISSION_BALANCE = {
  refillMs: 30 * MINUTE,
  swapMs: 60 * MINUTE,
  pointShare: 0.25,
  insteadOfPoints: 'bilberry',
  remembered: 12,
} as const;
