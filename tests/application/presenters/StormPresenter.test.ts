import { StormPresenter } from '@application/presenters/StormPresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;

function setup() {
  const world = {
    ...{ wallMs: 0, worldMs: 10 * HOUR, storm: null as { fromMs: number; untilMs: number } | null },
    ...{ phase: 'open', rescue: null as object | null, safe: true },
  };
  const sent: Command[] = [];
  const handlers = new Map<string, (event: never) => void>();
  const port = {
    query: ({ type }: Query) => {
      const { wallMs, worldMs, storm, phase, rescue, safe } = world;
      if (type === 'Time') return { wallMs, worldMs };
      if (type === 'Weather') return { worldMs, storm };
      if (type === 'Entrance') return { phase, rescue, rescueTo: { safe } };
      return null;
    },
    send: (command: Command) => sent.push(command) > 0,
    on: (type: string, handler: (event: never) => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  } as unknown as SimulationPort;
  const quiet = { notesOn: true, busy: false };
  const presenter = new StormPresenter(port, 5_000, quiet);
  const see = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  const emit = (event: DomainEvent) => handlers.get(event.type)?.(event as never);
  return { world, sent, quiet, presenter, see, emit };
}
const STORM = { fromMs: 11.5 * HOUR, untilMs: 13.5 * HOUR };

describe('StormPresenter', () => {
  it('counts down with the answers that make sense, and sends them', () => {
    const { world, sent, presenter, see } = setup();
    expect(see().card).toBeNull();
    world.storm = STORM;
    expect(see().card).toEqual({ minutesLeft: 90, answers: ['seal', 'rescue'] });
    presenter.answer('seal');
    presenter.answer('rescue');
    expect(sent).toEqual([
      { type: 'SealEntrance', sealed: true },
      { type: 'RescueBrood', on: true },
    ]);
    world.phase = 'closing';
    expect(see().card?.answers).toEqual(['rescue']);
    world.rescue = {};
    expect(see().card).toBeNull();
  });

  it('offers no rescue without a chamber out of the water, and no questions if they are off', () => {
    const { world, quiet, see } = setup();
    world.storm = STORM;
    world.safe = false;
    expect(see().card?.answers).toEqual(['seal']);
    quiet.notesOn = false;
    expect(see().card).toEqual({ minutesLeft: 90, answers: [] });
  });

  it('stays away once dismissed, until the next storm', () => {
    const { world, presenter, see } = setup();
    world.storm = STORM;
    see();
    presenter.dismiss();
    expect(see().card).toBeNull();
    world.storm = { fromMs: 12 * HOUR, untilMs: 14 * HOUR };
    expect(see().card).not.toBeNull();
  });

  it('goes when the rain comes, then tells what it cost for a while', () => {
    const { world, see, emit } = setup();
    world.storm = STORM;
    world.worldMs = 12 * HOUR;
    expect(see().card).toBeNull();
    emit({ type: 'BroodDrowned', count: 2 } as DomainEvent);
    emit({ type: 'CloudburstOver', flooded: true, ants: 3, sugarMg: 4, proteinMg: 1 });
    world.storm = null;
    expect(see().news).toEqual({ flooded: true, ants: 3, brood: 2, sugarMg: 4, proteinMg: 1 });
    world.wallMs = 5_000;
    expect(see().news).toBeNull();
  });
});
