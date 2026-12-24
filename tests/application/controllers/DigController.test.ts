import { DigController } from '@application/controllers/DigController';
import type { SimulationPort } from '@application/SimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import { describe, expect, it } from 'vitest';

function setup() {
  const sent: unknown[] = [];
  const port = { send: (command: unknown) => sent.push(command) } as unknown as SimulationPort;
  const shaft = (x: number) => ({ x0: x - 1, y0: 64, x1: x + 1, y1: 99 });
  return { sent, dig: new DigController(port, LABOR_BALANCE.dig.chambers.radii, shaft) };
}

describe('DigController', () => {
  it('marks a chamber where it is let go', () => {
    const { sent, dig } = setup();
    expect(dig.begin(20, 30)).toBe(false);
    dig.arm('brood');
    dig.begin(20, 30);
    dig.drag(22, 31);
    expect(dig.finish()).toBe(true);
    expect([sent, dig.armed]).toEqual([
      [{ type: 'MarkChamber', purpose: 'brood', x: 22, y: 31 }],
      null,
    ]);
  });

  it('marks the second way out at a column, whatever the height (M8-04)', () => {
    const { sent, dig } = setup();
    dig.arm('entrance');
    expect(dig.aimAt(30, 12)).toMatchObject({ purpose: null, x0: 29, y0: 64, x1: 31, y1: 99 });
    dig.finish();
    expect(sent).toEqual([{ type: 'MarkEntrance', x: 30 }]);
  });
});
