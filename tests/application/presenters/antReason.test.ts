import { antReason, sameReason } from '@application/presenters/antReason';
import type { ReasonsInfo } from '@application/queries/reasonAnswers';
import type { AntActivity } from '@domain/agents/AntActivity';
import { describe, expect, it } from 'vitest';

const activity = (kind: AntActivity['kind'], work: AntActivity['work']): AntActivity => ({
  kind,
  work,
  region: 0,
  chamber: null,
  food: null,
  young: null,
});

const reasons = (stayIn: ReasonsInfo['stayIn'] = null): ReasonsInfo => ({
  stayIn,
  works: {
    forage: { code: 'proteinLow' },
    tend: { code: 'split' },
    clean: { code: 'rule', when: 'dirty', count: 5 },
    nurse: { code: 'split' },
    dig: { code: 'split' },
    scout: { code: 'split' },
    guard: { code: 'split' },
    squad: { code: 'split' },
  },
});

describe('why an ant does what it does (M10-12)', () => {
  it('names the reason of its work, or what the work is for', () => {
    expect(antReason(activity('toFood', 'forage'), reasons())).toEqual({ code: 'proteinLow' });
    expect(antReason(activity('tending', 'tend'), reasons())).toEqual({ code: 'tend' });
    expect(antReason(activity('feeding', 'nurse'), reasons())).toEqual({ code: 'young' });
    expect(antReason(activity('dumping', 'clean'), reasons())).toEqual({
      code: 'rule',
      when: 'dirty',
      count: 5,
    });
  });

  it('says what keeps an idle ant in, but lets a working one be', () => {
    expect(antReason(activity('resting', 'forage'), reasons('weather'))).toEqual({
      code: 'weather',
    });
    expect(antReason(activity('walking', null), reasons('rule'))).toEqual({ code: 'ruleHome' });
    expect(antReason(activity('carrying', 'forage'), reasons('weather'))).toEqual({
      code: 'proteinLow',
    });
    expect(antReason(activity('resting', null), reasons())).toEqual({ code: 'free' });
  });

  it('puts sleep, the squad and the guard before the work', () => {
    expect(antReason(activity('dozing', 'forage'), reasons())).toEqual({ code: 'night' });
    expect(antReason(activity('rallying', 'squad'), reasons('alarm'))).toEqual({ code: 'squad' });
    expect(antReason(activity('guarding', 'guard'), reasons())).toEqual({ code: 'guard' });
    expect(antReason(null, reasons())).toBeNull();
  });

  it('tells apart reasons only by what they say', () => {
    const rule = { code: 'rule', when: 'dirty', count: 5 } as const;
    expect(sameReason(rule, { ...rule })).toBe(true);
    expect(sameReason(rule, { ...rule, count: 10 })).toBe(false);
    expect(sameReason({ code: 'free' }, null)).toBe(false);
  });
});
