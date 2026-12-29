import { SquadPointer } from '@app/scene/SquadPointer';
import type { SelectionController } from '@application/controllers/SelectionController';
import { SquadController } from '@application/controllers/SquadController';
import type { SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const squad = (slot: number, members: number[]) => ({ slot, members });

/** A scene where the pointer is always over `at`. */
function setup() {
  const sent: Command[] = [];
  const port = {
    ...fakePort({
      Squads: { squads: [squad(1, [11]), squad(2, [22])] },
      Prey: { id: 48, kind: 'nymph', x: 7, z: 8 },
      Food: { items: [{ id: 4, kind: 'apple', x: 50, z: 50, spoiled: false, left: 1 }] },
    }),
    send: (command: Command) => void sent.push(command),
  } as unknown as SimulationPort;
  const squads = new SquadController(port, {
    ...{ radiusMm: 25, foodReachMm: 12, startCount: 5 },
    antsForGoodOdds: () => 5,
  });
  const looked: number[] = [];
  const selection = { clear: () => {}, look: (id: number) => looked.push(id) };
  const pointer = new SquadPointer(squads, selection as unknown as SelectionController);
  const at = {
    ant: -1,
    flag: null as number | null,
    prey: -1,
    near: -1,
    ground: [0, 0] as number[] | null,
  };
  const scene = {
    pick: () => at.ant,
    pickFlag: () => at.flag,
    pickPrey: (_x: number, _y: number, aiming = false) => (aiming ? at.near : at.prey),
    pickGround: () => at.ground && new Float32Array(at.ground),
    aimMark: () => {},
  };
  const tap = (over: Partial<typeof at>) => {
    Object.assign(at, { ant: -1, flag: null, prey: -1, near: -1, ground: [0, 0] }, over);
    return pointer.tap(scene, 0, 0);
  };
  return { squads, sent, looked, tap };
}

describe('SquadPointer', () => {
  it('takes command by a member or a flag, and another squad’s takes over', () => {
    const { squads, looked, sent, tap } = setup();
    expect(tap({ ant: 11 })).toBe(true);
    expect([squads.selected, looked]).toEqual([1, [11]]);
    expect(tap({ flag: 2 })).toBe(true);
    expect(squads.selected).toBe(2);
    expect(sent).toEqual([]);
  });

  it('makes each click on the garden the selected squad’s target, over other ants too', () => {
    const { sent, tap } = setup();
    tap({ flag: 1 });
    tap({ ground: [10, 20] });
    tap({ ant: 99, ground: [50, 48] });
    expect(sent).toEqual([
      { type: 'SendSquad', slot: 1, x: 10, z: 20, foodId: null, preyId: null },
      { type: 'SendSquad', slot: 1, x: 50, z: 50, foodId: 4, preyId: null },
    ]);
  });

  it('leaves an insect to its card, even beside food; a selected squad hunts it (MS-09)', () => {
    const { squads, sent, tap } = setup();
    expect(tap({ prey: 48, ground: [50, 48] })).toBe(false);
    expect(squads.draft).toBeNull();
    tap({ flag: 1 });
    expect(tap({ prey: 48, ground: [10, 20] })).toBe(true);
    expect(sent).toEqual([{ type: 'SendSquad', slot: 1, x: 7, z: 8, foodId: null, preyId: 48 }]);
    // With the tool armed it plans a hunt, also with an ant over the insect.
    squads.arm();
    expect(tap({ prey: 48, ant: 99 })).toBe(true);
    expect(squads.draft).toMatchObject({ prey: 'nymph', preyId: 48 });
  });

  it('means the insect with a click near it, once a squad is selected', () => {
    const { sent, tap } = setup();
    expect(tap({ near: 48, ground: [10, 20] })).toBe(false);
    expect(sent).toEqual([]);
    // Another squad's flag beside it still takes command.
    tap({ flag: 1, near: 48 });
    expect(sent).toEqual([]);
    expect(tap({ near: 48, ground: [10, 20] })).toBe(true);
    expect(sent).toEqual([{ type: 'SendSquad', slot: 1, x: 7, z: 8, foodId: null, preyId: 48 }]);
  });

  it('leaves its own ant clicked again to the ant’s card', () => {
    const { squads, sent, tap } = setup();
    tap({ ant: 11 });
    expect(tap({ ant: 11 })).toBe(false);
    expect([squads.selected, sent]).toEqual([null, []]);
  });

  it('with none selected leaves food to its card (M5-02e), and the rest alone', () => {
    const { squads, tap } = setup();
    expect(tap({ ground: [50, 50] })).toBe(false);
    expect(squads.draft).toBeNull();
    expect(squads.aimAtFoodId(4)).toBe(true);
    expect(squads.draft?.food).toBe('apple');
    squads.putAway();
    expect(tap({ ant: 99, ground: [50, 50] })).toBe(false);
    expect(tap({ ground: [0, 0] })).toBe(false);
    expect(tap({ ground: null })).toBe(false);
  });
});
