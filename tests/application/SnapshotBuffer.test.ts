import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { describe, expect, it } from 'vitest';

function publish(buffer: SnapshotBuffer, simMs: number, x: number): void {
  const snapshot = buffer.beginWrite();
  snapshot.simMs = simMs;
  snapshot.antCount = 1;
  snapshot.antPose[0] = x;
  buffer.endWrite();
}

describe('SnapshotBuffer', () => {
  it('keeps the last two snapshots, writing over the older one', () => {
    const buffer = new SnapshotBuffer(4);
    publish(buffer, 100, 1);
    publish(buffer, 200, 2);
    expect(buffer.previous.antPose[0]).toBe(1);
    expect(buffer.current.antPose[0]).toBe(2);
    const older = buffer.previous;
    publish(buffer, 300, 3);
    expect(buffer.current).toBe(older);
    expect(buffer.previous.antPose[0]).toBe(2);
  });

  it('blends one snapshot period behind the simulation, without a jump at a new snapshot', () => {
    const buffer = new SnapshotBuffer(1);
    publish(buffer, 0, 0);
    publish(buffer, 100, 1);
    buffer.advanceClock(100);
    expect(buffer.blendNow(0, 20)).toBe(0);
    buffer.advanceClock(180);
    expect(buffer.blendNow(0.5, 20)).toBeCloseTo(0.9, 6);
    buffer.advanceClock(200);
    expect(buffer.blendNow(0, 20)).toBe(1);
    // The next snapshot arrives at 200: the drawn pose stays the same.
    publish(buffer, 200, 2);
    expect(buffer.blendNow(0, 20)).toBe(0);
    expect(buffer.alphaAt(500)).toBe(1);
  });

  it('shows the current snapshot when the two share a time', () => {
    const buffer = new SnapshotBuffer(1);
    expect(buffer.alphaAt(0)).toBe(1);
  });
});
