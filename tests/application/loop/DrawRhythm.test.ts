import { DrawRhythm } from '@application/loop/DrawRhythm';
import { describe, expect, it } from 'vitest';

const LIVE_MS = 1_000 / 60;

/** Frames drawn a second on a display of `hz`, whose frames come up to 2 ms late. */
function drawnPerSecond(hz: number, budgetMs: number): number {
  const rhythm = new DrawRhythm();
  let drawn = 0;
  const settle = 2 * hz;
  for (let k = 0; k < settle + 4 * hz; k++) {
    const due = rhythm.due((k * 1_000) / hz + (k % 3), budgetMs);
    if (due && k >= settle) drawn++;
  }
  return drawn / 4;
}

describe('DrawRhythm (ADR-0120)', () => {
  it('draws every frame of an ordinary display', () => {
    for (const hz of [50, 60, 75, 90]) expect(drawnPerSecond(hz, LIVE_MS)).toBeCloseTo(hz, 0);
  });

  it('leaves out whole frames of a fast one, never falling below 60', () => {
    expect(drawnPerSecond(120, LIVE_MS)).toBeCloseTo(60, 0);
    expect(drawnPerSecond(144, LIVE_MS)).toBeCloseTo(72, 0);
    expect(drawnPerSecond(240, LIVE_MS)).toBeCloseTo(60, 0);
  });

  it('draws everything without a budget', () => {
    expect(drawnPerSecond(144, 0)).toBeCloseTo(144, 0);
  });

  it('does not take a hidden tab for a slow display', () => {
    const rhythm = new DrawRhythm();
    const at = (frame: number) => (frame * 1_000) / 120;
    for (let k = 0; k < 400; k++) rhythm.due(at(k), LIVE_MS);
    const drawn = [400, 401, 402, 403].filter((k) => rhythm.due(60_000 + at(k), LIVE_MS));
    expect(drawn).toHaveLength(2);
  });
});
