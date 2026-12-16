import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SystemContext } from '@domain/sim/SimSystem';
import type { SquadRecruits } from '@domain/squad/SquadRecruits';
import { TrailSystem } from '@domain/trail/TrailSystem';
import { Trails } from '@domain/trail/Trails';
import { NO_TRAIL_HANDLERS, trailCommandHandlers } from '@domain/trail/trailCommandHandlers';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const B = DIRECTIVES_BALANCE.trails;
const ENTRANCE = { x: 30, z: 35 };

function setup(crew = 20) {
  const trails = new Trails([], B);
  const dead = new Set<number>();
  const free = () => crew - trails.size;
  const recruits = {
    free,
    pick: (_: unknown, count: number) =>
      Array.from({ length: crew }, (_unused, k) => k + 1)
        .filter((id) => !trails.has(id) && !dead.has(id))
        .slice(0, Math.min(count, free())),
  } as unknown as SquadRecruits;
  const weather = { kind: 'clear' };
  const colony = { population: { byId: (id: number) => (dead.has(id) ? null : { id }) } };
  const state = {
    ...createState(),
    trails,
    marks: new MarkRegistry(null),
    weather: weather as never,
    colony: colony as never,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...trailCommandHandlers(B, { halfMm: 250, entrance: ENTRANCE }, recruits),
  });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events.slice(before).find(({ type }) => type === 'CommandRejected');
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  const system = new TrailSystem(B, ['rain'], recruits);
  const pass = (ms: number) =>
    system.update({ state, events: sink, dtSim: ms } as unknown as SystemContext);
  return { trails, state, sink, run, pass, weather, dead };
}

const draw = (...points: number[]): Command => ({ type: 'DrawTrail', points });

describe('trail commands', () => {
  it('draw up to three trails from the entrance, and clear one', () => {
    const { trails, run, sink } = setup();
    expect(run(draw(130, 35))).toBeNull();
    expect(run(draw(30, 135))).toBeNull();
    expect(run(draw(-70, 35))).toBeNull();
    expect(run(draw(30, -65))).toBe('too-many');
    expect(trails.list.map(({ points }) => points.slice(0, 2))).toEqual(Array(3).fill([30, 35]));
    expect(trails.list[0]?.lengthMm).toBeCloseTo(100, 6);
    expect(run({ type: 'ClearTrail', slot: 2 })).toBeNull();
    expect(run({ type: 'ClearTrail', slot: 2 })).toBe('not-found');
    expect(sink.events).toContainEqual({ type: 'TrailEnded', slot: 2, reason: 'cleared' });
    expect(run(draw(30, -65))).toBeNull();
    expect(trails.list.map(({ slot }) => slot)).toEqual([1, 2, 3]);
  });

  it('refuse bad lines, and say why', () => {
    const { state, run } = setup();
    expect(run(draw(40, 35))).toBe('invalid-value');
    expect(run(draw(130))).toBe('invalid-value');
    expect(run(draw(Number.NaN, 5))).toBe('invalid-value');
    expect(run(draw(...Array(2 * B.mostDrawn + 2).fill(0)))).toBe('invalid-value');
    expect(run(draw(300, 35))).toBe('outside-garden');
    state.marks.add('avoid', 130, 35, 30);
    expect(run(draw(130, 35))).toBe('avoided');
    expect(setup(0).run(draw(130, 35))).toBe('no-free-ants');
  });

  it('do nothing where there is no colony', () => {
    expect(
      NO_TRAIL_HANDLERS.DrawTrail.validate(createState(), { type: 'DrawTrail', points: [] }),
    ).toBe('no-change');
  });
});

/** What one ant laid, left alone for `steps` steps of `ms`. */
function strengthAfter(ms: number, steps: number): number {
  const { trails, run, pass } = setup();
  run(draw(130, 35));
  pass(0);
  trails.finish(1);
  for (let k = 0; k < steps; k++) pass(ms);
  return trails.list[0]?.strength ?? 0;
}

describe('TrailSystem', () => {
  it('sends three free ants to a drawn trail, and others when those are gone', () => {
    const { trails, run, pass, dead } = setup();
    run(draw(130, 35));
    pass(1_000);
    expect(trails.list[0]?.layers).toEqual([1, 2, 3]);
    for (const id of [1, 2, 3]) dead.add(id);
    pass(1_000);
    expect(trails.list[0]?.layers).not.toContain(1);
    expect(trails.list[0]?.layers).toHaveLength(3);
  });

  it('keeps a drawn trail in rain, and washes a laid one off', () => {
    const { trails, run, pass, weather, sink } = setup();
    run(draw(130, 35));
    run(draw(30, 135));
    pass(1_000);
    for (const id of [1, 2, 3]) trails.finish(id);
    weather.kind = 'rain';
    for (let k = 0; k < 30 * 60; k++) pass(1_000);
    expect(trails.list.map(({ slot }) => slot)).toEqual([2]);
    expect(sink.events).toContainEqual({ type: 'TrailEnded', slot: 1, reason: 'washed' });
  });

  it('is gone once nobody has used it for hours', () => {
    expect(strengthAfter(60_000, 180)).toBe(0);
  });

  it('lets it fade alike in short and long steps', () => {
    expect(strengthAfter(1_000, 1_800)).toBeCloseTo(strengthAfter(60_000, 30), 9);
  });
});
