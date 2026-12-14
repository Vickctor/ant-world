import { DAY_BALANCE } from '@content/balance/day';
import type { SimState } from '@domain/sim/SimState';
import { DayCycle } from '@domain/time/DayCycle';
import { DAY_COMMAND_HANDLERS, NO_DAY_HANDLERS } from '@domain/time/dayCommandHandlers';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

function state(): SimState {
  return { ...createState(1), day: new DayCycle(null, DAY_BALANCE) };
}

describe('SetFollowDay', () => {
  const { validate, apply } = DAY_COMMAND_HANDLERS.SetFollowDay;

  it('turns the ants’ following of the day off and on', () => {
    const s = state();
    expect(validate(s, { type: 'SetFollowDay', follow: true })).toBe('no-change');
    expect(validate(s, { type: 'SetFollowDay', follow: false })).toBeNull();
    apply(s, { type: 'SetFollowDay', follow: false }, new RecordingSink());
    expect(s.day?.follow).toBe(false);
    expect(validate(s, { type: 'SetFollowDay', follow: 'no' as unknown as boolean })).toBe(
      'invalid-value',
    );
  });
});

describe('DebugSetTimeOfDay', () => {
  const { validate, apply } = DAY_COMMAND_HANDLERS.DebugSetTimeOfDay;
  const command = (minute: number | null) => ({ type: 'DebugSetTimeOfDay', minute }) as const;

  it('holds the time of day, and lets it go', () => {
    const s = state();
    expect(validate(s, command(null))).toBe('no-change');
    expect(validate(s, command(22 * 60))).toBeNull();
    apply(s, command(22 * 60), new RecordingSink());
    expect(s.day?.overrideMin).toBe(22 * 60);
    expect(validate(s, command(22 * 60))).toBe('no-change');
    apply(s, command(null), new RecordingSink());
    expect(s.day?.overrideMin).toBeNull();
  });

  it('refuses a minute outside the day', () => {
    for (const minute of [-1, 1_440, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validate(state(), command(minute))).toBe('invalid-value');
    }
  });

  it('has nothing to set without a garden', () => {
    expect(validate(createState(1), command(60))).toBe('no-change');
    expect(NO_DAY_HANDLERS.DebugSetTimeOfDay.validate(createState(1), command(60))).toBe(
      'no-change',
    );
    expect(
      NO_DAY_HANDLERS.SetFollowDay.validate(createState(1), {
        type: 'SetFollowDay',
        follow: false,
      }),
    ).toBe('no-change');
  });
});
