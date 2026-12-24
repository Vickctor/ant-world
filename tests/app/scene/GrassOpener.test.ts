import { GrassOpener } from '@app/scene/GrassOpener';
import type { FoodInfo } from '@application/SimulationPort';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { WorksInfo } from '@application/worksInfo';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

const FOCUS = { x: 0, y: 0, z: 0, distance: 160 };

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
  it('bares the leaves over the ants outside, where they are drawn', () => {
    const opener = new GrassOpener(ants(), null);
    opener.update(0, FOCUS);
    expect(opener.field.at(0, 0)).toBeGreaterThan(0.8);
    expect(opener.field.at(-95, 0)).toBe(0);
    expect(opener.field.at(112, 0)).toBe(0);
    opener.update(1, FOCUS);
    expect(opener.field.at(112, 0)).toBeGreaterThan(0);
  });

  it('uncovers the insects and the food too', () => {
    const opener = new GrassOpener(new SnapshotBuffer(1), ants());
    opener.sync({ version: 1, items: [{ x: -60, z: 40 }] } as unknown as FoodInfo, null);
    opener.update(1, FOCUS);
    expect(opener.field.at(110, 0)).toBeGreaterThan(0.8);
    expect(opener.field.at(-60, 40)).toBeGreaterThan(0.8);
  });

  it('uncovers the second way out and the depots (M8)', () => {
    const opener = new GrassOpener(new SnapshotBuffer(1), null);
    const works = { secondEntrance: { x: -46, z: 35 }, depots: [{ x: 90, z: -20 }] };
    opener.sync(null, works as unknown as WorksInfo);
    opener.update(1, FOCUS);
    expect(opener.field.at(-46, 35)).toBeGreaterThan(0.8);
    expect(opener.field.at(90, -20)).toBeGreaterThan(0.8);
    expect(opener.field.at(0, 0)).toBe(0);
  });
});
