import { formatDuration, formatHash, formatInteger, formatMs } from '@ui/i18n/format';
import { type MessageKey, t } from '@ui/i18n/t';
import { describe, expect, expectTypeOf, it } from 'vitest';

describe('t', () => {
  it('returns the Hungarian text and fills placeholders', () => {
    expect(t('phase.founding')).toBe('Alapítás');
    expect(t('hud.colonyDay', { day: 3 })).toBe('3. nap');
  });

  it('leaves a placeholder visible when its parameter is missing', () => {
    expect(t('hud.colonyDay')).toBe('{day}. nap');
    expect(t('hud.colonyDay', { other: 1 })).toBe('{day}. nap');
  });

  it('accepts only existing keys at compile time', () => {
    expectTypeOf<'debug.pause'>().toExtend<MessageKey>();
    expectTypeOf<'debug'>().not.toExtend<MessageKey>();
    // @ts-expect-error unknown key
    expect(t('hud.missing')).toBe('hud.missing');
  });
});

describe('format', () => {
  it('uses Hungarian number formatting', () => {
    expect(formatInteger(12_345)).toBe('12 345');
    expect(formatMs(1.25)).toMatch(/^1,[23] ms$/);
  });

  it('formats durations with days only when needed', () => {
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(3_723_000)).toBe('01:02:03');
    expect(formatDuration(2 * 86_400_000 + 5_000)).toBe('2 nap 00:00:05');
  });

  it('formats hashes as 8 hex digits', () => {
    expect(formatHash(255)).toBe('000000ff');
    expect(formatHash(0xdeadbeef)).toBe('deadbeef');
  });
});
