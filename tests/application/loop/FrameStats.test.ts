import { FrameStats } from '@application/loop/FrameStats';
import { describe, expect, it } from 'vitest';

describe('FrameStats', () => {
  it('is all zero before the first frame', () => {
    const stats = new FrameStats(4);
    expect([
      stats.averageFrameMs,
      stats.averageSimMs,
      stats.maxSimMs,
      stats.framesPerSecond,
    ]).toEqual([0, 0, 0, 0]);
  });

  it('averages over the last frames only', () => {
    const stats = new FrameStats(2);
    stats.record(100, 9, 5);
    stats.record(10, 1, 1);
    stats.record(30, 3, 2);
    expect(stats.averageFrameMs).toBe(20);
    expect(stats.averageSimMs).toBe(2);
    expect(stats.maxSimMs).toBe(3);
    expect(stats.averageSteps).toBe(1.5);
    expect(stats.framesPerSecond).toBe(50);
  });

  it('rejects an invalid window', () => {
    expect(() => new FrameStats(0)).toThrow(RangeError);
  });
});
