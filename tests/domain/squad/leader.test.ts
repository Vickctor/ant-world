import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { creditLeader, leadershipIn, leadershipOf } from '@domain/squad/leader';
import type { SquadRecruits } from '@domain/squad/SquadRecruits';
import { Squads } from '@domain/squad/Squads';
import { squadCommandHandlers } from '@domain/squad/squadCommandHandlers';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const ant = (id: number, favourite: boolean, caste = 'worker') => {
  const life = {
    led: 0,
    did(deed: string) {
      if (deed === 'led') this.led++;
    },
  };
  return { id, caste, favourite, life };
};

function setup() {
  const squads = new Squads([]);
  const ants = [ant(1, true, 'queen'), ant(11, false), ant(12, true), ant(13, true)];
  const colony = { population: { byId: (id: number) => ants.find((a) => a.id === id) ?? null } };
  const recruits = {
    forSquad: () => 3,
    pickSquad: () => [11],
  } as unknown as SquadRecruits;
  const state = {
    ...createState(),
    squads,
    marks: new MarkRegistry(null),
    colony: colony as never,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...squadCommandHandlers({ most: 2, radiusMm: 25 }, { halfMm: 250 }, recruits),
  });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events.slice(before).find(({ type }) => type === 'CommandRejected');
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  run({ type: 'FormSquad', x: 0, z: 0, foodId: null, count: 1 });
  const lead = (antId: number | null) => run({ type: 'SetSquadLeader', slot: 1, antId });
  const squad = squads.bySlot(1);
  if (!squad) throw new Error('a squad expected');
  return { state, squads, squad, lead, colony: colony as never };
}

describe('a squad leader', () => {
  it('helps more with every task behind it, up to a limit', () => {
    expect(leadershipOf(0)).toBeGreaterThan(1);
    expect(leadershipOf(3)).toBeGreaterThan(leadershipOf(0));
    expect(leadershipOf(1000)).toBe(leadershipOf(100));
  });

  it('is a favourite worker, taken into the squad', () => {
    const { squad, squads, lead } = setup();
    expect([lead(99), lead(1), lead(11)]).toEqual([
      'invalid-value',
      'invalid-value',
      'invalid-value',
    ]);
    expect(lead(12)).toBeNull();
    expect([squad.leader, squads.player(12) === squad, squad.size]).toEqual([12, true, 2]);
    expect(lead(12)).toBe('no-change');
    expect(lead(null)).toBeNull();
    expect([squad.leader, squad.size]).toEqual([null, 2]);
  });

  it('gains experience from a task seen through, and counts for it', () => {
    const { squad, lead, colony } = setup();
    expect(leadershipIn(colony, squad)).toBe(1);
    lead(12);
    creditLeader(colony, squad, 0 as never);
    expect(leadershipIn(colony, squad)).toBe(leadershipOf(1));
  });

  it('is forgotten by the squad once the ant is gone', () => {
    const { squad, squads, lead } = setup();
    lead(13);
    squads.lose(13);
    expect(squad.leader).toBeNull();
  });
});
