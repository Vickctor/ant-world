import type { Unsubscribe } from '@domain/core/EventBus';
import type { ColonyController } from './ColonyController';
import type { DigController } from './DigController';
import type { GuardController } from './GuardController';
import type { SquadController } from './SquadController';
import type { TrailController } from './TrailController';
import type { WorksController } from './WorksController';

interface Tool {
  readonly controller: { onChange(listener: () => void): Unsubscribe };
  readonly inUse: () => boolean;
  readonly putAway: () => void;
}

/**
 * Taking up one tool puts the others away: a click or a drag on the garden means one thing.
 * Planning or commanding a squad counts as one. The marks' tool and the dig tool leave each
 * other alone: one is the garden's, the other the nest's.
 */
export function oneToolAtATime(
  directives: ColonyController,
  dig: DigController,
  squads: SquadController,
  trails: TrailController,
  guards: GuardController,
  works: WorksController,
): void {
  const marking: readonly Tool[] = [
    {
      controller: directives,
      inUse: () => directives.tool !== null,
      putAway: () => directives.arm(null),
    },
    { controller: dig, inUse: () => dig.armed !== null, putAway: () => dig.arm(null) },
  ];
  const ordering: readonly Tool[] = [
    {
      controller: squads,
      inUse: () => squads.armed || squads.selected !== null,
      putAway: () => squads.putAway(),
    },
    { controller: trails, inUse: () => trails.armed, putAway: () => trails.putAway() },
    { controller: guards, inUse: () => guards.armed, putAway: () => guards.putAway() },
    { controller: works, inUse: () => works.armed, putAway: () => works.putAway() },
  ];
  for (const tool of [...marking, ...ordering]) {
    const others = [...(marking.includes(tool) ? [] : marking), ...ordering].filter(
      (other) => other !== tool,
    );
    tool.controller.onChange(() => {
      if (!tool.inUse()) return;
      for (const other of others) other.putAway();
    });
  }
}
