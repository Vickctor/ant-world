import { EASE_STEPS, PerfGovernor, type PictureEase } from '@application/loop/PerfGovernor';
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
    expect(steps).toEqual([EASE_STEPS[1], EASE_STEPS[2]]);
  });

  it('gives up effects last', () => {
    const { governor, run } = machine(({ plainer }) => (plainer ? 16.7 : 40));
    run(60);
    expect(governor.ease).toEqual({ resolution: 0.7, plainer: true });
  });

  it('gives everything back when the picture was not what was slow', () => {
    const { steps, governor, run } = machine(() => 33.3);
    run(120);
    expect(governor.ease).toBe(EASE_STEPS[0]);
    expect(steps).toHaveLength(EASE_STEPS.length);
  });

  it('tries the pixels again after a good minute, less and less often', () => {
    const { steps, run } = machine(({ resolution }) => (resolution === 1 ? 30 : 16.7));
    run(400);
    const tries = steps.filter((ease) => ease.resolution === 1).length;
    expect(tries).toBeGreaterThan(0);
    expect(tries).toBeLessThan(4);
  });

  it('does not take a pause for a slow picture', () => {
    const governor = new PerfGovernor(() => expect.unreachable());
    for (let k = 0; k < 2_000; k++) governor.frame(k % 30 === 0 ? 900 : 24);
  });
});
