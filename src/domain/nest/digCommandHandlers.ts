import type { CommandOf, RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import type { EntranceMound } from '../world/EntranceMound';
import { CHAMBER_PURPOSES } from '../world/Zone';
import type { NestArchitect } from './NestArchitect';
import { isSunBox } from './SunChamber';

/** What a dig mark may be (content/balance/labor.ts `dig.marks`), in voxels. */
export interface DigMarkRules {
  readonly maxMarks: number;
  /** The largest area one mark may cover. */
  readonly maxAreaVoxels: number;
  /** The rows under the ground's top a mark keeps clear of, so the roof holds. */
  readonly roofVoxels: number;
}

/** Where the debug panel's soil goes (M3-01b): the mound, a pellet's size, the drop ring. */
export interface SoilDrop {
  readonly mound: EntranceMound;
  readonly pelletMm3: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** The ring around the entrance the pellets are dropped on (mm). */
  readonly ringMm: readonly [number, number];
}

/** The golden angle (rad): pellets spread evenly round the ring, the same in every game. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/**
 * The ring's radius steps by the plastic number's fraction: unlike the golden one it does not
 * follow the angle, so the pellets spread over the ring instead of lying on one spiral.
 */
const PLASTIC_STEP = 0.754_877_666;
/** The most pellets one debug command drops. */
const MAX_DEBUG_PELLETS = 50_000;

/**
 * Handlers of the player's dig marks (M3-01, ADR-0053): a rectangle of the slice in grid
 * voxels (x across, y up), inside the nest and under its roof, not too big; the marks are dug
 * in the order they were made, and any of them may be taken away.
 */
export function digCommandHandlers(
  rules: DigMarkRules,
  drop: SoilDrop | null = null,
  architect: NestArchitect | null = null,
): Pick<CommandHandlers, DigCommand> {
  return {
    MarkChamber: chamberHandler(architect),
    DebugAddSoil: {
      validate(state, command) {
        const { pellets } = command;
        if (!Number.isInteger(pellets) || pellets < 1 || pellets > MAX_DEBUG_PELLETS) {
          return 'invalid-value';
        }
        return drop && state.digging ? null : 'not-found';
      },
      apply(state, command) {
        if (drop) addSoil(state, drop, command.pellets);
      },
    },
    MarkDig: {
      validate: (state, command) => validMark(state, command, rules),
      apply(state, command) {
        const { x0, y0, x1, y1 } = command;
        state.digging?.add(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
      },
    },
    ClearDigMark: {
      validate(state, command) {
        if (!Number.isInteger(command.markId)) return 'invalid-value';
        const mark = state.digging?.byId(command.markId);
        if (!mark) return 'not-found';
        // The sun chamber belongs to its upgrade (M3-02b): it is not the player's to take away.
        return isSunBox(mark) ? 'no-change' : null;
      },
      apply(state, command) {
        state.digging?.remove(command.markId);
      },
    },
  };
}

function validMark(
  state: SimState,
  command: CommandOf<'MarkDig'>,
  rules: DigMarkRules,
): RejectionCode | null {
  const { x0, y0, x1, y1 } = command;
  if (![x0, y0, x1, y1].every(Number.isInteger)) return 'invalid-value';
  const { digging, nest } = state;
  if (!digging || !nest) return 'no-change';
  const top = nest.sy - 1 - rules.roofVoxels;
  const inside = (x: number, y: number) => x >= 0 && x < nest.sx && y >= 0 && y <= top;
  if (!inside(x0, y0) || !inside(x1, y1)) return 'outside-nest';
  const area = (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1);
  if (area > rules.maxAreaVoxels) return 'invalid-value';
  return digging.marks.length >= rules.maxMarks ? 'too-many' : null;
}

/** Where there is no nest to dig (the measurement scene). */
export const NO_DIG_HANDLERS: Pick<CommandHandlers, DigCommand> = {
  MarkChamber: { validate: () => 'no-change', apply: () => {} },
  DebugAddSoil: { validate: () => 'not-found', apply: () => {} },
  MarkDig: { validate: () => 'no-change', apply: () => {} },
  ClearDigMark: { validate: () => 'not-found', apply: () => {} },
};

type DigCommand = 'MarkDig' | 'MarkChamber' | 'ClearDigMark' | 'DebugAddSoil';

/**
 * A chamber where the player clicked (M3-02, ADR-0055): the architect sizes it and says why
 * it cannot go there; a chamber is dug like any mark, in turn.
 */
function chamberHandler(architect: NestArchitect | null): CommandHandlers['MarkChamber'] {
  return {
    validate(state, command) {
      const { purpose, x, y } = command;
      if (!CHAMBER_PURPOSES.includes(purpose)) return 'invalid-value';
      if (!Number.isInteger(x) || !Number.isInteger(y)) return 'invalid-value';
      // The treasury waits for its upgrade (M5-05a).
      if (purpose === 'treasury' && !(state.colony?.projects.level('treasury') ?? 0))
        return 'locked';
      const { digging, zones } = state;
      if (!architect || !digging || !zones) return 'no-change';
      return architect.check(digging, zones, purpose, x, y);
    },
    apply(state, command) {
      if (!architect) return;
      const box = architect.box(command.purpose, command.x, command.y);
      state.digging?.add(box.x0, box.y0, box.x1, box.y1, command.purpose);
    },
  };
}

/** Drops `pellets` around the entrance as diggers would, counted with the soil carried out. */
function addSoil(state: SimState, drop: SoilDrop, pellets: number): void {
  const [inner, outer] = drop.ringMm;
  for (let p = 0; p < pellets; p++) {
    const angle = p * GOLDEN_ANGLE;
    const r = inner + (outer - inner) * ((p * PLASTIC_STEP) % 1);
    state.digging?.deposit(drop.pelletMm3);
    drop.mound.deposit(
      drop.pelletMm3,
      drop.entrance.x + Math.cos(angle) * r,
      drop.entrance.z + Math.sin(angle) * r,
    );
  }
}
