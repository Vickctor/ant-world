import { EyeGesture } from '@view3d/scene/EyeGesture';
import { describe, expect, it } from 'vitest';

const TIMES = { bite: { lastsS: 0.36, meetsS: 0.17 }, tapS: 0.26 };

describe('EyeGesture (M9-08)', () => {
  it('opens the jaws, and they meet once a bite', () => {
    const gesture = new EyeGesture(TIMES);
    expect(gesture.jaws).toBe(0);
    gesture.bite();
    let met = 0;
    let widest = 0;
    for (let k = 0; k < 60; k++) {
      if (gesture.advance(1 / 60)) met++;
      widest = Math.max(widest, gesture.jaws);
    }
    expect(met).toBe(1);
    expect(widest).toBeGreaterThan(0.9);
    expect(gesture.biting).toBe(false);
  });

  it('reaches out to feel, the antennae in turns, and back', () => {
    const gesture = new EyeGesture(TIMES);
    gesture.feeling = true;
    for (let k = 0; k < 60; k++) gesture.advance(1 / 60);
    expect(gesture.reach).toBeGreaterThan(0.95);
    expect(gesture.tap(1) + gesture.tap(-1)).toBeCloseTo(gesture.reach);
    gesture.feeling = false;
    for (let k = 0; k < 120; k++) gesture.advance(1 / 60);
    expect(gesture.reach).toBeLessThan(0.01);
  });
});
