import { TimeKeeper } from '@application/loop/TimeKeeper';
import { epochMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../support/fakePlatform';

function setup() {
  const clock = new FakeClock();
  const keeper = new TimeKeeper(clock);
  keeper.sample(); // anchor
  return { clock, keeper };
}

describe('TimeKeeper', () => {
  it('credits nothing on the first sample', () => {
    const keeper = new TimeKeeper(new FakeClock());
    expect(keeper.sample()).toBe('normal');
    expect(keeper.dtMs).toBe(0);
  });

  it('reports ordinary frames with their monotonic duration', () => {
    const { clock, keeper } = setup();
    clock.advance(16);
    expect(keeper.sample()).toBe('normal');
    expect(keeper.dtMs).toBe(16);
    expect(keeper.wallNow).toBe(clock.wall);
  });

  it('treats a long frame as a gap (hidden tab, sleep), but keeps its live share', () => {
    const { clock, keeper } = setup();
    clock.advance(1_501);
    expect(keeper.sample()).toBe('gap');
    // One frame's credit is lived, the rest is the absence: a slow machine still moves on.
    expect(keeper.dtMs).toBe(250);
    expect(keeper.gapMs).toBe(1_251);
  });

  it('treats wall time running far ahead of monotonic time as a gap', () => {
    const { clock, keeper } = setup();
    clock.monotonic += 16;
    clock.wall += 60_000;
    expect(keeper.sample()).toBe('gap');
    expect(keeper.dtMs).toBe(16);
    expect(keeper.gapMs).toBe(60_000 - 16);
  });

  it('reports a backwards wall clock as an anomaly and re-anchors', () => {
    const { clock, keeper } = setup();
    clock.monotonic += 16;
    clock.wall -= 3_600_000;
    expect(keeper.sample()).toBe('anomaly');
    clock.advance(16);
    expect(keeper.sample()).toBe('normal');
    expect(keeper.dtMs).toBe(16);
  });

  it('tolerates small backwards corrections of the wall clock', () => {
    const { clock, keeper } = setup();
    clock.monotonic += 16;
    clock.wall -= 500;
    expect(keeper.sample()).toBe('normal');
  });

  it('keeps the game wall time going forward when the clock is turned back', () => {
    const { clock, keeper } = setup();
    const start = keeper.wallNow;
    clock.monotonic += 16;
    clock.wall -= 3_600_000;
    expect(keeper.sample()).toBe('anomaly');
    expect(keeper.wallNow).toBe(start + 16);
    expect([keeper.anomalies, keeper.lastAnomalyMs]).toEqual([1, 3_600_000]);
    clock.advance(1_000);
    keeper.sample();
    expect(keeper.wallNow).toBe(start + 1_016);
    // The hour it was turned back, plus the frame in which it jumped.
    expect(keeper.clockOffsetMs).toBe(3_600_016);
  });

  it('credits nothing when a turned-back clock is set right again', () => {
    const { clock, keeper } = setup();
    clock.monotonic += 16;
    clock.wall -= 3_600_000;
    keeper.sample();
    clock.advance(600_000); // ten minutes of live play
    keeper.sample();
    clock.monotonic += 16;
    clock.wall += 3_600_000; // the clock is put right
    expect(keeper.sample()).toBe('normal');
    expect(keeper.dtMs).toBe(16);
    // The game lived the two 16 ms frames in which the clock jumped, so it is that far ahead.
    expect(keeper.clockOffsetMs).toBe(32);
    clock.monotonic += 16;
    clock.wall += 7_200_000; // and then two hours ahead: only those are new
    expect(keeper.sample()).toBe('gap');
    expect(keeper.gapMs).toBe(7_200_000 - 32 - 16);
  });

  describe('resuming a saved game', () => {
    function resumed(savedWall: number) {
      const clock = new FakeClock();
      const keeper = new TimeKeeper(clock);
      keeper.resumeFrom(epochMs(savedWall));
      return { clock, keeper };
    }

    it('measures the absence from the saved wall time', () => {
      const { clock, keeper } = resumed(1_800_000_000_000 - 8 * 3_600_000);
      expect(keeper.sample()).toBe('gap');
      expect(keeper.gapMs).toBe(8 * 3_600_000);
      expect(keeper.wallNow).toBe(clock.wall);
      clock.advance(16);
      expect(keeper.sample()).toBe('normal');
    });

    it('treats a quick reload as an ordinary frame', () => {
      const { keeper } = resumed(1_800_000_000_000 - 2_000);
      expect(keeper.sample()).toBe('normal');
      expect(keeper.dtMs).toBe(0);
    });

    it('credits nothing when the clock is behind the save', () => {
      const saved = 1_800_000_000_000 + 3_600_000;
      const { clock, keeper } = resumed(saved);
      expect(keeper.sample()).toBe('anomaly');
      expect(keeper.wallNow).toBe(saved);
      clock.advance(3_600_000 + 60_000);
      expect(keeper.sample()).toBe('gap'); // a long frame: only the minute past the save is new
      expect(keeper.dtMs + keeper.gapMs).toBe(60_000);
    });

    it('never credits a long frame more than the wall time it has not lived', () => {
      const saved = 1_800_000_000_000 + 3_600_000;
      const { clock, keeper } = resumed(saved);
      keeper.sample();
      clock.advance(3_600_000 + 100);
      expect(keeper.sample()).toBe('gap');
      expect(keeper.dtMs).toBe(100);
      expect(keeper.gapMs).toBe(0);
    });
  });

  it('jumps the game’s wall time ahead for the debug panel, and keeps it ahead (M2-05)', () => {
    const { clock, keeper } = setup();
    keeper.jump(3_600_000);
    expect(keeper.wallNow).toBe(clock.wall + 3_600_000);
    clock.advance(16);
    expect(keeper.sample()).toBe('normal');
    expect(keeper.wallNow).toBe(clock.wall + 3_600_000);
    expect(keeper.clockOffsetMs).toBe(3_600_000);
    expect(() => keeper.jump(0)).toThrow(RangeError);
  });
});
