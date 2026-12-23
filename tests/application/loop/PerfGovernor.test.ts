import { PerfGovernor, type PictureEase } from '@application/loop/PerfGovernor';
import { describe, expect, it } from 'vitest';

/** A machine whose frames take what `cost` says of the picture's ease. */
function machine(cost: (ease: PictureEase) => number) {
  const steps: PictureEase[] = [];
  const governor = new PerfGovernor((ease) => steps.push(ease));
  const run = (seconds: number): void => {
    for (let ms = 0; ms < seconds * 1_000; ) {
      const frame = cost(governor.ease);
      governor.frame(frame);
      ms += frame;
    }
  };
  return { steps, governor, run };
}

describe('PerfGovernor (MR-07)', () => {
  it('leaves a fast machine alone, and single long frames too', () => {
    let frames = 0;
    const { steps, run } = machine(() => (++frames % 20 === 0 ? 60 : 16.7));
    run(120);
    expect(steps).toEqual([]);
  });

  it('gives up pixels first, and stops where the frames come in time', () => {
    const { steps, run } = machine(({ resolution }) => (resolution < 0.8 ? 16.7 : 30));
    run(30);
    expect(steps.map((ease) => ease.resolution)).toEqual([0.85, 0.7]);
  });

  it('gives up effects last', () => {
    const { governor, run } = machine(({ plainer }) => (plainer ? 16.7 : 40));
    run(60);
    expect(governor.ease).toEqual({ resolution: 0.7, plainer: true });
  });

  it('gives everything back when the picture was not what was slow', () => {
    const { steps, governor, run } = machine(() => 33.3);
    run(120);
    expect(governor.ease).toEqual({ resolution: 1, plainer: false });
    expect(steps).toHaveLength(4);
  });

  it('tries the pixels again after a good minute, less and less often', () => {
    const { steps, run } = machine(({ resolution }) => (resolution === 1 ? 30 : 16.7));
    run(400);
    const tries = steps.filter((ease) => ease.resolution === 1).length;
    expect(tries).toBeGreaterThan(0);
    expect(tries).toBeLessThan(4);
  });

  it('comes all the way back after a passing load: the pixels first, the effects last', () => {
    let busy = true;
    const { steps, governor, run } = machine(({ plainer }) => (busy && !plainer ? 40 : 16.7));
    run(30);
    expect(governor.ease).toEqual({ resolution: 0.7, plainer: true });
    busy = false;
    const down = steps.length;
    run(240);
    expect(steps.slice(down)).toEqual([
      { resolution: 0.85, plainer: true },
      { resolution: 1, plainer: true },
      { resolution: 1, plainer: false },
    ]);
  });

  it('watches again after a long rest, when easing did not help the first time', () => {
    let limited = true;
    const { governor, run } = machine(({ plainer }) => (limited || !plainer ? 33.3 : 16.7));
    run(120);
    expect(governor.ease).toEqual({ resolution: 1, plainer: false });
    limited = false;
    run(660);
    expect(governor.ease.plainer).toBe(true);
  });

  it('does not take a pause for a slow picture', () => {
    const governor = new PerfGovernor(() => expect.unreachable());
    for (let k = 0; k < 2_000; k++) governor.frame(k % 30 === 0 ? 900 : 24);
  });
});
