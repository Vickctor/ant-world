import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';

type PlayerCommands = Pick<
  CommandHandlers,
  'TakeAnt' | 'ReleaseAnt' | 'SteerAnt' | 'AntAct' | 'AntTrail'
>;

/** Tells whether she can be walked in a region of the world. */
export interface WalkedRegions {
  knows(region: number): boolean;
}

/** Handlers of the player's own ant (M9-02, ADR-0124): into her, out of her, and which way. */
export function playerCommandHandlers(walk: WalkedRegions): PlayerCommands {
  return {
    TakeAnt: {
      validate(state, { antId }) {
        const labor = state.labor;
        const i = labor?.agents.indexOf(antId) ?? -1;
        if (!labor || i < 0) return 'not-found';
        if (labor.agents.caste(i) === 'queen') return 'invalid-value';
        // Hurt or frightened, she is on her way home and will not be turned.
        if (state.squads?.isHurt(antId)) return 'busy';
        return walk.knows(labor.moves.region[i] ?? 0) ? null : 'outside-garden';
      },
      apply(state, { antId }) {
        state.labor?.player.take(antId);
      },
    },
    ReleaseAnt: {
      validate: notInAny,
      apply(state) {
        state.labor?.player.end('left');
      },
    },
    SteerAnt: {
      validate: (state, { yaw }) => (Number.isFinite(yaw) ? notInAny(state) : 'invalid-value'),
      apply(state, { yaw, ahead, side, run }) {
        const player = state.labor?.player;
        if (!player) return;
        player.yaw = yaw;
        player.ahead = ahead;
        player.side = side;
        player.run = run;
      },
    },
    AntAct: {
      validate: notInAny,
      apply(state) {
        if (state.labor) state.labor.player.asked = true;
      },
    },
    AntTrail: {
      validate: notInAny,
      apply(state) {
        if (state.labor) state.labor.player.trailAsked = true;
      },
    },
  };
}

function notInAny(state: SimState): 'not-found' | null {
  return state.labor?.player.id == null ? 'not-found' : null;
}

/** Where there is no colony (the measurement scene): nobody to walk. */
export const NO_PLAYER_HANDLERS: PlayerCommands = {
  TakeAnt: { validate: () => 'not-found', apply: () => {} },
  ReleaseAnt: { validate: () => 'not-found', apply: () => {} },
  SteerAnt: { validate: () => 'not-found', apply: () => {} },
  AntAct: { validate: () => 'not-found', apply: () => {} },
  AntTrail: { validate: () => 'not-found', apply: () => {} },
};
