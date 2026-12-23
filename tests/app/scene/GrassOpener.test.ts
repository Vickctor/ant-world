import { GrassOpener } from '@app/scene/GrassOpener';
import type { FoodInfo } from '@application/SimulationPort';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

const FOCUS = { x: 0, y: 0, z: 0, distance: 160 };
const EYE = { x: 0, y: 150, z: 60 };

/** Two ants outside and one in the nest, all stepping 10 mm along x between two snapshots. */
function ants(): SnapshotBuffer {
  const buffer = new SnapshotBuffer(4);
  for (const step of [0, 10]) {
    const snapshot = buffer.beginWrite();
    snapshot.antCount = 3;
    for (const [slot, x, region] of [
      [0, 0, REGION_SURFACE],
      [1, 100, REGION_SURFACE],
      [2, -100, REGION_NEST],
    ] as const) {
      snapshot.antId[slot] = slot + 7;
      snapshot.antPose[slot * 7] = x + step;
      snapshot.antVisual[slot * 4] = region;
    }
    buffer.endWrite();
  }
  return buffer;
}

describe('GrassOpener (M7-05)', () => {
  it('opens the grass at the ants outside, where they are drawn', () => {
    const opener = new GrassOpener(ants(), null, { selected: null });
    opener.update(0.016, 0, EYE, FOCUS);
    expect(opener.field.at(0, 0, 2)).toBeGreaterThan(0.8);
    expect(opener.field.at(-95, 0, 2)).toBe(0);
    expect(opener.field.at(122, 0, 2)).toBe(0);
    opener.update(0.016, 1, EYE, FOCUS);
    expect(opener.field.at(122, 0, 2)).toBeGreaterThan(0);
  });

  it('opens wider round the picked ant and closes again, little by little', () => {
    const selection: { selected: number | null } = { selected: 7 };
    const opener = new GrassOpener(ants(), null, selection);
    opener.update(0.05, 1, EYE, FOCUS);
    const first = opener.field.at(-12, 0, 2);
    for (let k = 0; k < 10; k++) opener.update(0.05, 1, EYE, FOCUS);
    expect(opener.field.at(-12, 0, 2)).toBeGreaterThan(first);
    const open = opener.field.at(-12, 0, 2);
    expect(open).toBeGreaterThan(0.2);
    selection.selected = null;
    opener.update(0.05, 1, EYE, FOCUS);
    expect(opener.field.at(-12, 0, 2)).toBeGreaterThan(open / 2);
    for (let k = 0; k < 10; k++) opener.update(0.05, 1, EYE, FOCUS);
    expect(opener.field.at(-12, 0, 2)).toBeLessThan(first);
  });

  it('uncovers the insects and the food too', () => {
    const opener = new GrassOpener(new SnapshotBuffer(1), ants(), { selected: null });
    opener.sync({ version: 1, items: [{ x: -60, z: 40 }] } as unknown as FoodInfo);
    opener.update(0.016, 1, EYE, FOCUS);
    expect(opener.field.at(110, 0, 3)).toBeGreaterThan(0.8);
    expect(opener.field.at(-60, 40, 3)).toBeGreaterThan(0.8);
  });
});
