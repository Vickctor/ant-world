import { StoreRoom } from '@domain/colony/StoreRoom';
import { Stores } from '@domain/colony/Stores';
import { mg } from '@domain/core/units';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

const zone = (id: number, purpose: Zone['purpose'], x: number): Zone => ({
  id,
  purpose,
  x,
  y: 0,
  radiusX: 2,
  radiusY: 2,
});
/** One chamber: π · 2.5² mm³, with a mg of sugar and a tenth of protein in each. */
const FACE = Math.PI * 2.5 * 2.5;

function room(zones: readonly Zone[]): StoreRoom {
  const balance = { mgPerMm3: { sugar: 1, protein: 0.1 }, closedFrom: 0.95, foundingShare: 0.5 };
  return new StoreRoom(zones, { voxelMm: 1, depthVoxels: 1 }, balance, { x: 0, y: 0 });
}

function stores(sugar: number, protein = 0): Stores {
  return new Stores({ sugar: mg(sugar), protein: mg(protein), water: mg(0) });
}

describe('StoreRoom', () => {
  it('keeps sugar and protein apart, and water without a limit', () => {
    const store = room([zone(0, 'store', 5), zone(1, 'brood', 9)]);
    expect(store.capacity('sugar')).toBeCloseTo(FACE);
    expect(store.capacity('protein')).toBeCloseTo(FACE / 10);
    expect(store.capacity('water')).toBe(Number.POSITIVE_INFINITY);
    const full = stores(FACE);
    expect(store.roomFor(full, 'sugar')).toBeCloseTo(0);
    expect(store.closed(full, 'sugar')).toBe(true);
    expect(store.closed(full, 'protein')).toBe(false);
  });

  it('keeps food in half the founding chamber of a nest in fresh soil (M3-04)', () => {
    const store = room([zone(0, 'founding', 5)]);
    expect(store.capacity('sugar')).toBeCloseTo(FACE / 2);
    expect(store.filling(stores(0))).toBe(0);
    expect(store.lyingIn(stores(1), zone(0, 'founding', 5), 'sugar')).toBeCloseTo(1);
    // A store chamber dug later fills after it, being farther from the entrance.
    const both = room([zone(0, 'founding', 5), zone(1, 'store', 9)]);
    expect(both.capacity('sugar')).toBeCloseTo(FACE * 1.5);
    expect(both.filling(stores(FACE / 2, FACE / 20))).toBe(1);
  });

  it('has no limit where the nest has no store chamber', () => {
    expect(room([]).capacity('sugar')).toBe(Number.POSITIVE_INFINITY);
    expect(room([]).closed(stores(1e6), 'sugar')).toBe(false);
  });

  it('fills the nearer chamber first, whichever was dug first', () => {
    const far = zone(0, 'store', 50);
    const near = zone(1, 'store', 5);
    const store = room([far, near]);
    const some = stores(FACE / 2);
    expect(store.filling(some)).toBe(1);
    expect(store.lyingIn(some, near, 'sugar')).toBeCloseTo(FACE / 2);
    expect(store.lyingIn(some, far, 'sugar')).toBe(0);
    const more = stores(FACE * 1.5, FACE / 10);
    expect(store.lyingIn(more, near, 'sugar')).toBeCloseTo(FACE);
    expect(store.lyingIn(more, far, 'sugar')).toBeCloseTo(FACE / 2);
    expect(store.filling(more)).toBe(0);
  });

  it('a new store chamber opens it again', () => {
    const zones = [zone(0, 'store', 5)];
    const store = room(zones);
    const full = stores(FACE);
    expect(store.closed(full, 'sugar')).toBe(true);
    zones.push(zone(1, 'store', 9));
    expect(store.closed(full, 'sugar')).toBe(false);
  });
});
