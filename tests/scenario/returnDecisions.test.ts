import { situationsAfter } from '@application/returns/situations';
import type { SimulationPort } from '@application/SimulationPort';
import { RETURN_BALANCE } from '@content/balance/returns';
import { describe, expect, it } from 'vitest';
import { chooseGrounds } from '../support/foragingPlayer';
import { playLevels } from '../support/levelPlayer';
import { month } from '../support/longPlay';

/** Decisions on return (MJ-03, ADR-0145). */
describe('return decisions', () => {
  it('usually has something for the player after a day away', () => {
    const asked: number[] = [];
    const visit = (port: SimulationPort, step: () => void) => {
      const record = port.query({ type: 'Absence' });
      if (record) asked.push(situationsAfter(port, record, RETURN_BALANCE).length);
      chooseGrounds(port);
      playLevels(port, step);
    };
    month({ seed: 23, days: 21, visit });
    expect(asked.length).toBe(20);
    expect(asked.filter((n) => n > 0).length).toBeGreaterThan(asked.length * 0.6);
    expect(Math.max(...asked)).toBeLessThanOrEqual(RETURN_BALANCE.most);
  }, 180_000);
});
