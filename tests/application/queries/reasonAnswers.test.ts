import { ReasonAnswers } from '@application/queries/reasonAnswers';
import { NOTES_BALANCE } from '@content/balance/notes';
import { ColonyRules } from '@domain/colonyRules/ColonyRules';
import { Shelter } from '@domain/labor/Shelter';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';

function setup() {
  const rules = new ColonyRules();
  const state = {
    clock: { worldMs: 1 },
    temporary: { rules, shift: null, alarmUntil: null, seal: { keepsIn: false } },
    weather: { kind: 'clear' },
    day: null,
    chronicle: { gauges: { seen: false } },
  } as unknown as SimState;
  const answers = new ReasonAnswers(state, new Shelter(['rain']), NOTES_BALANCE.shift);
  return { rules, state, answers };
}

describe('ReasonAnswers (M10-12)', () => {
  it('reads an active rule, and keeps to the split without one', () => {
    const { rules, answers } = setup();
    expect(answers.info().works.forage).toEqual({ code: 'split' });
    rules.replace([{ when: 'spider', act: 'forage', count: 5, on: true }]);
    rules.turn(0, true, 1);
    expect(answers.info().works.forage).toEqual({ code: 'rule', when: 'spider', count: 5 });
    expect(answers.info().stayIn).toBeNull();
  });

  it('names what keeps everyone in, the player’s order before the weather', () => {
    const { rules, state, answers } = setup();
    (state as { weather: { kind: string } }).weather = { kind: 'rain' };
    expect(answers.info().stayIn).toBe('weather');
    rules.replace([{ when: 'spider', act: 'comeHome', count: 5, on: true }]);
    rules.turn(0, true, 1);
    expect(answers.info().stayIn).toBe('rule');
  });
});
