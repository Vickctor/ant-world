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
  it('sends the rebalanced split', () => {
    const { fake, sent } = port();
    const controller = new ColonyController(fake, 30);
    const shares = { forage: 15, tend: 10, clean: 5, dig: 0, scout: 5, nurse: 35, reserve: 30 };
    const moved = { forage: 3, tend: 80, clean: 1, dig: 0, scout: 1, nurse: 8, reserve: 7 };
    expect(controller.setShare(shares, 'tend', 80)).toEqual(moved);
    expect(sent).toEqual([{ type: 'SetWorkShares', shares: moved }]);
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
