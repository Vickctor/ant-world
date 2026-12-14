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
    expect(controller.setShare({ forage: 50, tend: 50, clean: 0 }, 'tend', 80)).toEqual({
      forage: 20,
      tend: 80,
      clean: 0,
    });
    expect(sent).toEqual([{ type: 'SetWorkShares', shares: { forage: 20, tend: 80, clean: 0 } }]);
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
