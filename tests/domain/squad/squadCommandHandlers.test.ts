import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { NOTHING_CARRIED } from '@domain/squad/Squad';
import type { SquadRecruits } from '@domain/squad/SquadRecruits';
import { Squads } from '@domain/squad/Squads';
import { NO_SQUAD_HANDLERS, squadCommandHandlers } from '@domain/squad/squadCommandHandlers';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const NO_HUNT = { prey: null, sent: 2, attacking: false, waitedMs: 0, leader: null };
const RULES = { most: 2, radiusMm: 25 };

function setup(crew = 5) {
  const squads = new Squads([]);
  const free = () => crew - squads.size;
  const recruits = {
    forSquad: free,
    forHunt: () => free() + 3,
    pickSquad: (_: unknown, count: number) =>
      [11, 12, 13, 14, 15].filter((id) => !squads.has(id)).slice(0, Math.min(count, free())),
  } as unknown as SquadRecruits;
  const resin = { id: 9, x: 60, z: 40, kind: 'resin' };
  const food = {
    byId: (id: number) => (id === 7 ? { id, x: 30, z: 40 } : id === 9 ? resin : null),
  };
  const day = { nightRest: false };
  const state = {
    ...createState(),
    squads,
    marks: new MarkRegistry(null),
    food: food as never,
    day: day as never,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...squadCommandHandlers(RULES, { halfMm: 250 }, recruits),
  });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events.slice(before).find(({ type }) => type === 'CommandRejected');
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { state, squads, sink, run, day };
}

const form = (over: Partial<Extract<Command, { type: 'FormSquad' }>> = {}): Command => ({
  type: 'FormSquad',
  x: 100,
  z: 50,
  foodId: null,
  count: 2,
  ...over,
});
const send = (over: Partial<Extract<Command, { type: 'SendSquad' }>> = {}): Command => ({
  type: 'SendSquad',
  slot: 1,
  x: -60,
  z: 10,
  foodId: null,
  ...over,
});

describe('squad commands', () => {
  it('form squads of different ants, up to the most there can be', () => {
    const { squads, run } = setup();
    expect(run(form())).toBeNull();
    expect(run(form({ foodId: 7 }))).toBeNull();
    expect(squads.data()).toEqual([
      {
        slot: 1,
        x: 100,
        z: 50,
        radiusMm: 25,
        item: null,
        ...NO_HUNT,
        awake: false,
        ants: [11, 12],
        loads: 0,
        carried: NOTHING_CARRIED,
      },
      {
        slot: 2,
        x: 30,
        z: 40,
        radiusMm: 25,
        item: 7,
        ...NO_HUNT,
        awake: false,
        ants: [13, 14],
        loads: 0,
        carried: NOTHING_CARRIED,
      },
    ]);
    expect(run(form())).toBe('too-many');
  });

  it('send a squad elsewhere, with the ants it has', () => {
    const { squads, run } = setup();
    run(form());
    expect(run(send({ foodId: 7 }))).toBeNull();
    expect(squads.data()[0]).toMatchObject({ x: 30, z: 40, item: 7, ants: [11, 12] });
    expect(run(send())).toBeNull();
    expect(squads.data()[0]).toMatchObject({ x: -60, z: 10, item: null, ants: [11, 12] });
    expect(run(send({ slot: 2 }))).toBe('not-found');
  });

  it('given at night keep the squad up for that night', () => {
    const { squads, run, day } = setup();
    run(form());
    day.nightRest = true;
    run(send());
    expect(squads.bySlot(1)?.order.awake).toBe(true);
  });

  it('turn down what cannot be', () => {
    const { state, squads, run } = setup();
    for (const bad of [{ count: 0 }, { count: 1.5 }, { x: Number.NaN }, { foodId: 0.5 }]) {
      expect(run(form(bad))).toBe('invalid-value');
    }
    expect(run(form({ x: 251 }))).toBe('outside-garden');
    expect(run(form({ foodId: 8 }))).toBe('not-found');
    state.marks.add('avoid', 100, 50, 20);
    expect(run(form())).toBe('avoided');
    expect(squads.list).toEqual([]);
    expect(setup(0).run(form())).toBe('no-free-ants');
  });

  it('for a hunt count the workers it may borrow too (M8-15)', () => {
    const { state, run } = setup(0);
    state.prey = { byId: (id: number) => (id === 5 ? { id } : null), spot() {} } as never;
    expect(run(form())).toBe('no-free-ants');
    expect(run(form({ preyId: 5 }))).toBeNull();
  });

  it('disband a squad', () => {
    const { squads, sink, run } = setup();
    expect(run({ type: 'DisbandSquad', slot: 1 })).toBe('no-change');
    run(form());
    squads.of(11)?.took({ sugarMg: 0.8, proteinMg: 0, waterMg: 0 });
    expect(run({ type: 'DisbandSquad', slot: 1 })).toBeNull();
    expect(squads.size).toBe(0);
    expect(sink.events).toContainEqual({
      type: 'SquadEnded',
      slot: 1,
      reason: 'disbanded',
      loads: 1,
    });
  });

  it('have nobody to send without a colony', () => {
    const state = createState();
    expect(NO_SQUAD_HANDLERS.FormSquad.validate(state, form() as never)).toBe('no-change');
    expect(NO_SQUAD_HANDLERS.SendSquad.validate(state, send() as never)).toBe('no-change');
  });
});

describe('a squad sent for a rare material (M5-05a)', () => {
  it('is refused until the nest has a treasury', () => {
    const { state, run } = setup();
    expect(run(form({ foodId: 9, x: 60, z: 40 }))).toBe('no-treasury');
    Object.assign(state, {
      zones: { count: (purpose: string) => (purpose === 'treasury' ? 1 : 0) },
    });
    expect(run(form({ foodId: 9, x: 60, z: 40 }))).toBeNull();
  });
});
