import { DebugController } from '@application/controllers/DebugController';
import type { GameLoop } from '@application/loop/GameLoop';
import type { SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { yearDayOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

describe('DebugController.setDate (M4-01)', () => {
  const sent: Command[] = [];
  const port: SimulationPort = { ...fakePort({}), send: (command) => void sent.push(command) };
  const controller = new DebugController(port, {} as GameLoop);

  it('goes to the middle of a season, winter past the year’s end too, and back', () => {
    controller.setDate('summer');
    controller.setDate('winter');
    controller.setDate(null);
    expect(sent).toEqual([
      { type: 'DebugSetDate', dayOfYear: yearDayOf(7, 16) },
      { type: 'DebugSetDate', dayOfYear: yearDayOf(1, 15) },
      { type: 'DebugSetDate', dayOfYear: null },
    ]);
  });
});
