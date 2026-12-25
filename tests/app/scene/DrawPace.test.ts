import { describe, expect, it } from 'vitest';
import { DrawPace } from '../../../src/app/scene/DrawPace';

function display(state: { sparing: boolean; paused: boolean; halved?: boolean }) {
  const pace = new DrawPace({
    sparing: () => state.sparing,
    halved: () => state.halved ?? false,
    paused: () => state.paused,
  });
  let now = 0;
  /** Frames drawn in `seconds` of a 60 Hz display. */
  const run = (seconds: number): number => {
    let drawn = 0;
    for (let k = 0; k < seconds * 60; k++) {
      now += 1_000 / 60;
      if (pace.due(now)) drawn++;
    }
    return drawn;
  };
  return { pace, run };
}

describe('DrawPace (ADR-0120)', () => {
  it('draws half as often while the game stands paused', () => {
    const state = { sparing: true, paused: false };
    const { pace, run } = display(state);
    expect(run(2)).toBe(120);
    state.paused = true;
    expect(run(2)).toBeCloseTo(60, -1);
    expect(pace.still).toBe(true);
  });

  it('rests between two drawings where the tests ask for it (ADR-0156)', () => {
    const pace = new DrawPace({
      ...{ sparing: () => false, halved: () => false, paused: () => false },
      restMs: 250,
    });
    let drawn = 0;
    for (let now = 0; now < 2_000; now += 10) if (pace.due(now)) drawn++;
    expect(drawn).toBe(8);
    // The machine is not judged by it.
    expect(pace.still).toBe(true);
  });

  it('is live again at the player’s first gesture, for as long as the camera glides', () => {
    const { pace, run } = display({ sparing: true, paused: true });
    run(2);
    pace.touch();
    expect(run(1.5)).toBe(90);
    expect(pace.still).toBe(false);
    run(1);
    expect(pace.still).toBe(true);
  });

  it('draws every second frame at half the rate, thrifty or not (ADR-0154)', () => {
    for (const sparing of [true, false]) {
      const state = { sparing, paused: false, halved: true };
      const { pace, run } = display(state);
      expect(run(2)).toBeCloseTo(60, -1);
      // Slow on purpose: the picture is still judged, against twice the time.
      expect(pace.still).toBe(false);
      expect(pace.stretch).toBe(2);
      state.halved = false;
      expect(run(2)).toBe(120);
      expect(pace.stretch).toBe(1);
    }
  });

  it('draws every frame when the player turned it off', () => {
    const { run } = display({ sparing: false, paused: true });
    expect(run(2)).toBe(120);
  });
});
