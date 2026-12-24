import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { StateHasher } from '@domain/core/StateHasher';
import { Trails } from '@domain/trail/Trails';
import { describe, expect, it } from 'vitest';

const B = DIRECTIVES_BALANCE.trails;
const line = { slot: 1, points: [0, 0, 60, 0, 60, 40], strength: 1, laidMm: 0, layers: [] };
const events = () => {
  const told: DomainEvent[] = [];
  return { told, emit: (event: DomainEvent) => void told.push(event) };
};
const hash = (trails: Trails) => new StateHasher().add(trails).digest();

describe('Roof', () => {
  it('grows pellet by pellet from the entrance on, and says once when it is whole', () => {
    const trails = new Trails([{ ...line, roof: 0 }], B);
    const sink = events();
    const spot = { x: 0, z: 0 };
    const site = trails.next();
    if (!site) throw new Error('a roof to build expected');
    expect(site.missing).toBe(100 * B.roof.pelletsPerMm);
    site.add(site.missing * 0.8, sink);
    site.spot(0, spot);
    expect(spot.x).toBeCloseTo(60, 5);
    expect(spot.z).toBeCloseTo(20, 5);
    expect([trails.anyCovered, trails.coveredTo(60, 40), trails.hides(30, 0)]).toEqual([
      false,
      false,
      false,
    ]);
    site.add(1_000, sink);
    site.add(1, sink);
    expect(sink.told).toEqual([{ type: 'TrailCovered', slot: 1 }]);
    expect(trails.next()).toBeNull();
    expect([trails.anyCovered, trails.coveredTo(60, 40), trails.hides(30, 0)]).toEqual([
      true,
      true,
      true,
    ]);
    expect([trails.coveredTo(200, 0), trails.hides(30, 40)]).toEqual([false, false]);
  });

  it('leaves the hash of a game without roofs as it was, and is saved', () => {
    const bare = new Trails([{ ...line, roof: null }], B);
    const begun = new Trails([{ ...line, roof: 0 }], B);
    expect(hash(begun)).not.toBe(hash(bare));
    expect(begun.data()).toEqual([{ ...line, roof: 0 }]);
  });
});
