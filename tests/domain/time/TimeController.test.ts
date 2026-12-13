import { TIME_BALANCE } from '@content/balance/time';
import { GAME_PHASES, isGamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { describe, expect, it } from 'vitest';

describe('TimeController', () => {
  it('follows the policy of the current phase', () => {
    const time = new TimeController('founding');
    expect(time.bioScale).toBe(200);
    expect(time.offline).toBe('frozen');

    expect(time.setPhase('established')).toBe('founding');
    expect(time.phase).toBe('established');
    expect(time.bioScale).toBe(TIME_BALANCE.phases.established.bioScale);
    expect(time.offline).toBe('simulated');
  });

  it('freezes absence time during landing and founding only', () => {
    const offline = GAME_PHASES.map((phase) => new TimeController(phase).offline);
    expect(offline).toEqual(['frozen', 'frozen', 'simulated']);
  });

  it('applies the debug override until it is removed', () => {
    const time = new TimeController('established');
    time.setBioScaleOverride(1_000);
    expect(time.bioScale).toBe(1_000);
    time.setPhase('founding');
    expect(time.bioScale).toBe(1_000);
    time.setBioScaleOverride(null);
    expect(time.bioScale).toBe(200);
  });

  it('rejects invalid overrides', () => {
    const time = new TimeController('established');
    for (const scale of [0, -1, Number.NaN, TIME_BALANCE.debug.maxBioScale + 1]) {
      expect(() => time.setBioScaleOverride(scale)).toThrow(RangeError);
    }
    expect(time.bioScaleOverride).toBeNull();
  });

  it('runs the garden on the wall time unless the debug accelerator says otherwise', () => {
    const time = new TimeController('established');
    expect(time.worldScale).toBe(1);
    time.setWorldScaleOverride(600);
    expect(time.worldScale).toBe(600);
    expect(time.worldScaleOverride).toBe(600);
    for (const scale of [0.5, 0, Number.NaN, TIME_BALANCE.debug.maxWorldScale + 1]) {
      expect(() => time.setWorldScaleOverride(scale)).toThrow(RangeError);
    }
    time.setWorldScaleOverride(null);
    expect(time.worldScale).toBe(1);
  });

  it('recognises game phases', () => {
    expect(isGamePhase('founding')).toBe(true);
    expect(isGamePhase('hibernation')).toBe(false);
    expect(isGamePhase(1)).toBe(false);
  });
});
