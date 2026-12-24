import { WORKS_BALANCE } from '@content/balance/works';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { depotFoodId } from '@domain/works/DepotStore';
import { Earthworks } from '@domain/works/Earthworks';
import { worksCommandHandlers } from '@domain/works/worksCommandHandlers';
import { FoodItem } from '@domain/world/FoodItem';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const ENTRANCE = { x: 0, z: 0 };

function setup() {
  const works = new Earthworks(null, WORKS_BALANCE, ENTRANCE);
  const marks = new MarkRegistry(null);
  const food = new SurfaceFood();
  const digging = new NestDigging(NO_DIGGING);
  const state = { ...createState(), works, marks, food, digging };
  const sink = new RecordingSink();
  const dry = (x: number, z: number) => ({ x, z: Math.max(z, -100) });
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...worksCommandHandlers({ halfMm: 1_000, entrance: ENTRANCE, dry }),
  });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events.slice(before).find(({ type }) => type === 'CommandRejected');
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { works, marks, food, digging, run };
}

const depot = (x: number, z: number): Command => ({ type: 'PlaceDepot', x, z });

describe('the earthworks’ commands', () => {
  it('ask for the rampart once', () => {
    const { works, run } = setup();
    expect(run({ type: 'BuildRampart' })).toBeNull();
    expect(works.rampart?.pellets).toBe(0);
    expect(run({ type: 'BuildRampart' })).toBe('no-change');
  });

  it('mark two depots on dry ground, apart from the nest and each other', () => {
    const { works, marks, run } = setup();
    expect(run(depot(50, 0))).toBe('too-close');
    expect(run(depot(2_000, 0))).toBe('outside-garden');
    expect(run(depot(Number.NaN, 0))).toBe('invalid-value');
    marks.add('avoid', 500, 500, 60);
    expect(run(depot(510, 500))).toBe('avoided');
    expect(run(depot(300, -120))).toBeNull();
    expect(works.depot(1)?.ring.z).toBe(-100);
    expect(run(depot(320, -120))).toBe('too-close');
    expect(run(depot(-300, 0))).toBeNull();
    expect(run(depot(0, 600))).toBe('too-many');
  });

  it('keep a depot off the second way out, dug or only marked (M8-04)', () => {
    const { works, digging, run } = setup();
    const { doors } = works;
    const x = doors.gardenX(140);
    const box = doors.box(140);
    expect(Math.abs(x)).toBeGreaterThan(WORKS_BALANCE.depots.clearMm);
    digging.add(box.x0, box.y0, box.x1, box.y1);
    expect(run(depot(x + 5, 0))).toBe('too-close');
    digging.remove(digging.marks[0]?.id ?? 0);
    doors.open(140);
    expect(run(depot(x + 5, 0))).toBe('too-close');
  });

  it('give a depot up with the food in it', () => {
    const { works, food, run } = setup();
    run(depot(300, 0));
    food.add(
      new FoodItem({
        ...{ id: depotFoodId(1), kind: 'depot', scale: 1, x: 300, z: 0, yaw: 0, spoiled: false },
        ...{ appearedAt: 0, freshUntil: 1, goneAt: 2, takenMg: 0 },
        ...{ sugarMg: 1, proteinMg: 0, waterMg: 0 },
      }),
    );
    expect(run({ type: 'RemoveDepot', slot: 1 })).toBeNull();
    expect([works.depots.length, food.items.length]).toEqual([0, 0]);
    expect(run({ type: 'RemoveDepot', slot: 1 })).toBe('not-found');
  });
});
