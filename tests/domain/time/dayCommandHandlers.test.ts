import { DAY_BALANCE } from '@content/balance/day';
import { SEASON_BALANCE } from '@content/balance/seasons';
import { epochMs, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { DayCycle } from '@domain/time/DayCycle';
import { DAY_COMMAND_HANDLERS, NO_DAY_HANDLERS } from '@domain/time/dayCommandHandlers';
import { SeasonClock } from '@domain/time/SeasonClock';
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

const DAY_MS = 86_400_000;

describe('DebugSetDate (M4-01)', () => {
  const { validate, apply } = DAY_COMMAND_HANDLERS.DebugSetDate;
  const command = (dayOfYear: number | null) => ({ type: 'DebugSetDate', dayOfYear }) as const;
  const withYear = (): SimState => {
    const s = createState(1);
    // A garden whose clock has met the wall clock.
    s.clock.advance(simMs(20), 1, epochMs(DAY_MS * 3));
    return { ...s, season: yearOf() };
  };
  const yearOf = () =>
    new SeasonClock(
      new FixedOffsetCalendar(),
      { mode: 'garden', originMs: 0 },
      null,
      SEASON_BALANCE,
    );

  it('shifts the date to a day of the year, and takes the shift back', () => {
    const s = withYear();
    expect(validate(s, command(null))).toBe('no-change');
    expect(validate(s, command(20))).toBeNull();
    apply(s, command(20), new RecordingSink());
    expect(s.season?.dayOfYear(s.clock.worldMs)).toBe(20);
    expect(s.season?.seasonAt(s.clock.worldMs)).toBe('winter');
    expect(validate(s, command(null))).toBeNull();
    apply(s, command(null), new RecordingSink());
    expect(s.season?.shiftDays).toBe(0);
  });

  it('refuses a day outside the year, and has nothing to shift without a year', () => {
    for (const day of [-1, 365, 1.5, Number.NaN]) {
      expect(validate(withYear(), command(day))).toBe('invalid-value');
    }
    expect(validate(createState(1), command(20))).toBe('no-change');
    // …nor before the garden's first step.
    expect(validate({ ...createState(1), season: yearOf() }, command(20))).toBe('no-change');
    expect(NO_DAY_HANDLERS.DebugSetDate.validate(withYear(), command(20))).toBe('no-change');
  });
});
