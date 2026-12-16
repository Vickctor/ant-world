import { ColonyController } from '@application/controllers/ColonyController';
import type { SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

function port() {
  const sent: Command[] = [];
  const fake = { send: (command: Command) => sent.push(command) } as unknown as SimulationPort;
  return { fake, sent };
}

describe('ColonyController', () => {
  it('assigns workers from the free ones, the other works as they were (MS-01b)', () => {
    const { fake, sent } = port();
    const controller = new ColonyController(fake, 30);
    const shares = {
      forage: 3,
      tend: 2,
      clean: 1,
      dig: 1,
      scout: 1,
      nurse: 4,
      guard: 0,
      reserve: 3,
    };
    expect(controller.assign(shares, 'tend', 4)).toEqual({ ...shares, tend: 4, reserve: 1 });
    expect(controller.assign(shares, 'nurse', -6)).toEqual({
      ...shares,
      nurse: 0,
      guard: 0,
      reserve: 7,
    });
    expect(controller.assign(shares, 'forage', 90)).toEqual({ ...shares, forage: 6, reserve: 0 });
    expect(sent).toEqual([
      { type: 'AssignWorkers', kind: 'tend', count: 4 },
      { type: 'AssignWorkers', kind: 'nurse', count: 0 },
      { type: 'AssignWorkers', kind: 'forage', count: 6 },
    ]);
    const none = { ...shares, reserve: 0 };
    expect(controller.assign(none, 'forage', 4)).toBe(none);
    expect(sent).toHaveLength(3);
  });

  it('places a mark where the garden is clicked with the tool armed, then disarms it', () => {
    const { fake, sent } = port();
    const controller = new ColonyController(fake, 30);
    let changes = 0;
    controller.onChange(() => changes++);
    // Without a tool the click is for the ants.
    expect(controller.placeMark(10, 20)).toBe(false);
    controller.arm('avoid');
    controller.arm('avoid');
    expect(controller.tool).toBe('avoid');
    expect(controller.placeMark(10, 20)).toBe(true);
    expect(controller.tool).toBeNull();
    expect(changes).toBe(2);
    controller.clearMark(4);
    expect(sent).toEqual([
      { type: 'MarkSurface', kind: 'avoid', x: 10, z: 20, radiusMm: 30 },
      { type: 'ClearMark', markId: 4 },
    ]);
  });
});
