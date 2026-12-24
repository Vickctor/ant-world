import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { AwayStep } from '@domain/labor/away/AwayStep';
import { layTrails, reachAlong } from '@domain/labor/away/awayTrails';
import { Trail } from '@domain/trail/Trail';
import { Trails } from '@domain/trail/Trails';
import { describe, expect, it } from 'vitest';

const B = DIRECTIVES_BALANCE.trails;
const drawn = {
  slot: 1,
  points: [0, 0, 100, 0],
  strength: 0,
  laidMm: 0,
  layers: [4, 5],
  roof: null,
};

function lay(dtMs: number, steps: number) {
  const events: DomainEvent[] = [];
  const trails = new Trails([drawn], B);
  const step = { trails, dtMs, pace: 1, events: { emit: (e: DomainEvent) => events.push(e) } };
  for (let k = 0; k < steps; k++) layTrails(step as unknown as AwayStep, 10);
  return { trail: trails.list[0], events };
}

describe('the trails while the player is away', () => {
  it('are laid once the ants have walked their length, however long the steps', () => {
    expect(lay(1_000, 9).trail?.laid).toBe(false);
    expect(lay(1_000, 9).trail?.laidMm).toBeCloseTo(90, 9);
    for (const { trail, events } of [lay(1_000, 10), lay(60_000, 1)]) {
      expect(trail?.strength).toBeCloseTo(1 - (1 - B.laidShare) ** 2, 9);
      expect(trail?.layers).toEqual([]);
      expect(events).toEqual([{ type: 'TrailLaid', slot: 1 }]);
    }
  });

  it('shorten the way to what they lead to', () => {
    const strong = new Trail({ ...drawn, strength: 1, layers: [] }, B);
    expect(reachAlong(strong, { x: 110, z: 0 }, 1, 0)).toBeCloseTo(90, 9);
    const faint = new Trail({ ...drawn, strength: 0.1, layers: [] }, B);
    expect(reachAlong(faint, { x: 100, z: 0 }, 1, 0)).toBeGreaterThan(95);
    // Ants that know the way walk it faster still (M5-04, route knowledge).
    expect(reachAlong(strong, { x: 110, z: 0 }, 1, 0.25)).toBeLessThan(90);
  });
});
