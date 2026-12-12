import { TimeKeeper } from '@application/loop/TimeKeeper';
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

  it('treats a long frame as a gap (hidden tab, sleep)', () => {
    const { clock, keeper } = setup();
    clock.advance(1_501);
    expect(keeper.sample()).toBe('gap');
    expect(keeper.gapMs).toBe(1_501);
    expect(keeper.dtMs).toBe(0);
  });

  it('treats wall time running far ahead of monotonic time as a gap', () => {
    const { clock, keeper } = setup();
    clock.monotonic += 16;
    clock.wall += 60_000;
    expect(keeper.sample()).toBe('gap');
    expect(keeper.gapMs).toBe(60_000);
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
});
