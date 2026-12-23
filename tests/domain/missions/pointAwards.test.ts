import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { pointsFor } from '@domain/missions/pointAwards';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';

const FROM = UPGRADE_BALANCE.pointsFrom;

function made(count: number): SimState {
  return {
    observations: { made: Array.from({ length: count }, () => ({})) },
  } as unknown as SimState;
}

const hunt = (outcome: 'killed' | 'escaped'): DomainEvent => ({
  type: 'InsectFought',
  prey: 'beetle',
  outcome,
  lost: 0,
});

describe('pointsFor (M5-04)', () => {
  it('gives a point for every new stamp', () => {
    expect(pointsFor({ type: 'StampEarned', id: 'insect' }, made(0))).toBe(FROM.stamp);
  });

  it('gives a point for every fifth observation', () => {
    const observed: DomainEvent = { type: 'ObservationMade', id: 'grooming', antId: 3 } as never;
    const points = [1, 2, 3, 4, 5, 6, 10].map((count) => pointsFor(observed, made(count)));
    expect(points).toEqual([0, 0, 0, 0, 1, 0, 1]);
  });

  it('gives a point for a hunt that killed its insect, and none for one that fled', () => {
    expect(pointsFor(hunt('killed'), made(0))).toBe(FROM.hunt);
    expect(pointsFor(hunt('escaped'), made(0))).toBe(0);
    // Each squad's own end of it gives nothing more.
    const squad = {
      type: 'HuntEnded',
      slot: 1,
      prey: 'beetle',
      outcome: 'killed',
      lost: 0,
    } as const;
    expect(pointsFor(squad, made(0))).toBe(0);
  });

  it('gives a point for the spider driven off, and none when it left by itself', () => {
    const left = (driven: boolean): DomainEvent => ({
      type: 'SpiderLeft',
      caught: 0,
      killed: false,
      driven,
    });
    expect(pointsFor(left(true), made(0))).toBe(FROM.spider);
    expect(pointsFor(left(false), made(0))).toBe(0);
    expect(pointsFor({ type: 'UpgradeDone', upgrade: 'larvaFeast' }, made(0))).toBe(0);
  });
});
