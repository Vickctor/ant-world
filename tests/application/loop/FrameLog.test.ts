import { FrameLog } from '@application/loop/FrameLog';
import { describe, expect, it } from 'vitest';

describe('FrameLog (ADR-0156)', () => {
  it('tells each place apart, and keeps quiet about what was hardly seen', () => {
    const log = new FrameLog();
    for (let i = 0; i < 100; i++) log.note('garden', i % 10 === 0 ? 90 : 40);
    for (let i = 0; i < 100; i++) log.note('slice', 16);
    log.note('eye', 16);
    expect(log.read()).toEqual([
      { place: 'garden', middleMs: 40, slowMs: 90 },
      { place: 'slice', middleMs: 16, slowMs: 16 },
    ]);
  });

  it('leaves out the time the tab was hidden', () => {
    const log = new FrameLog();
    for (let i = 0; i < 100; i++) log.note('garden', i % 2 ? 16 : 60_000);
    expect(log.read()).toEqual([]);
  });
});
