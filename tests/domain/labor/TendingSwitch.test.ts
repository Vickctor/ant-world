import { TendingSwitch } from '@domain/labor/TendingSwitch';
import { describe, expect, it } from 'vitest';

describe('TendingSwitch (M2-05)', () => {
  it('asks the walking ants, the time-away labour while it works, then the ants again', () => {
    const tending = new TendingSwitch({ tendersAt: (plant) => plant + 1 });
    expect(tending.tendersAt(2)).toBe(3);
    tending.use({ tendersAt: () => 0.5 });
    expect(tending.tendersAt(2)).toBe(0.5);
    tending.use(null);
    expect(tending.tendersAt(2)).toBe(3);
  });
});
