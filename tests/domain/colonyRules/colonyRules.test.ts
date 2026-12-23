import { COLONY_RULES } from '@content/balance/colonyRules';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { ColonyRuleSystem } from '@domain/colonyRules/ColonyRuleSystem';
import { type ColonyRule, ColonyRules } from '@domain/colonyRules/ColonyRules';
import { ruleSlots } from '@domain/colonyRules/colonyRuleCommandHandlers';
import { parseRules } from '@domain/colonyRules/parseSavedRules';
import { RuledShares } from '@domain/colonyRules/RuledShares';
import { EntranceSeal } from '@domain/entrance/EntranceSeal';
import { WorkShares } from '@domain/labor/WorkShares';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SimState } from '@domain/sim/SimState';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { outsideSplit } from '../../support/shares';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const rule = (over: Partial<ColonyRule> = {}): ColonyRule => ({
  when: 'proteinLow',
  act: 'forage',
  count: 5,
  on: true,
  ...over,
});

/** A colony whose protein store the test sets, with the given rules over a clock it moves. */
function setup(...set: ColonyRule[]) {
  const colony = testColony(1, 1, 30);
  const rules = new ColonyRules();
  rules.replace(set);
  const clock = { worldMs: 1 };
  const state = {
    colony,
    clock,
    temporary: { rules, shift: null, seal: new EntranceSeal() },
    prey: { items: [] },
  } as unknown as SimState;
  const system = new ColonyRuleSystem({
    species: new SpeciesProfile(LASIUS_NIGER),
    needs: { cleanlinessOf: () => 100 } as never,
    occasions: { raining: () => false, rainStart: () => null } as never,
  });
  const sink = new RecordingSink();
  const step = () => system.update({ state, events: sink } as never);
  const protein = (mg: number) => {
    colony.stores.withdraw('protein', colony.stores.amount('protein'));
    colony.stores.deposit('protein', mg as never);
  };
  return { state, rules, clock, step, sink, protein };
}

describe('the colony’s rules (M10-11)', () => {
  it('comes on when its condition holds, and tells of it', () => {
    const { rules, step, sink, protein } = setup(rule());
    protein(0);
    step();
    expect(rules.list[0]?.active).toBe(true);
    expect(sink.events).toEqual([{ type: 'RuleFired', when: 'proteinLow', act: 'forage' }]);
  });

  it('holds a while before it switches back, and stays off once switched off', () => {
    const { rules, clock, step, protein } = setup(rule());
    protein(0);
    step();
    protein(1_000_000);
    clock.worldMs += COLONY_RULES.holdMs - 1;
    step();
    expect(rules.list[0]?.active).toBe(true);
    clock.worldMs += 1;
    step();
    expect(rules.list[0]?.active).toBe(false);
    rules.replace([rule({ on: false })]);
    protein(0);
    step();
    expect(rules.list[0]?.active).toBe(false);
  });

  it('sends free ants, the higher rule first, and leaves the player’s split alone', () => {
    const { state, step, protein } = setup(rule({ count: 20 }), rule({ act: 'clean', count: 20 }));
    const base = new WorkShares(outsideSplit(20, 0, 0));
    const before = base.crewOf(30);
    protein(0);
    step();
    const moved = new RuledShares().apply(state, base);
    const taken = Math.min(20, before.reserve);
    expect(moved.crewOf(30)).toMatchObject({
      forage: before.forage + taken,
      clean: before.clean + before.reserve - taken,
    });
    expect(base.crewOf(30)).toEqual(before);
  });

  it('keeps everyone in while the rule says so', () => {
    const { rules, step, protein } = setup(rule({ act: 'comeHome' }));
    protein(0);
    expect(rules.stayIn).toBe(false);
    step();
    expect(rules.stayIn).toBe(true);
  });

  it('digs the entrance open when the rule that closed it is dropped', () => {
    const { state, rules, step, protein } = setup(rule({ act: 'seal' }));
    protein(0);
    step();
    expect(state.temporary?.seal.phase).toBe('closing');
    rules.replace([]);
    step();
    expect(state.temporary?.seal.phase).toBe('open');
  });

  it('keeps its state while it stays the same, and reads back what it saves', () => {
    const { rules, step, protein } = setup(rule());
    protein(0);
    step();
    rules.replace([rule({ count: 10 }), rule({ when: 'spider', act: 'seal' })]);
    expect(rules.list.map((r) => r.active)).toEqual([true, false]);
    expect(parseRules(JSON.parse(JSON.stringify(rules.data())), 'rules')).toEqual(rules.data());
    rules.replace([rule({ when: 'dirty' })]);
    expect(rules.list[0]?.active).toBe(false);
  });
});

describe('SetRules', () => {
  const run = (rules: unknown): RejectionCode | null => {
    const state = {
      ...createState(),
      colony: testColony(),
      temporary: { rules: new ColonyRules() },
    };
    const sink = new RecordingSink();
    const processor = new CommandProcessor(testCommandHandlers());
    processor.enqueue({ type: 'SetRules', rules } as Command);
    processor.applyQueued(state as never, sink);
    const event = sink.events[0];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };

  it('takes as many rules as the colony has room for, and only whole ones', () => {
    expect(ruleSlots({ colony: testColony() })).toBe(1);
    expect(run([rule()])).toBeNull();
    expect(run([])).toBeNull();
    expect(run([rule(), rule()])).toBe('invalid-value');
    expect(run([rule({ count: 4 })])).toBe('invalid-value');
    expect(run([{ ...rule(), when: 'never' }])).toBe('invalid-value');
  });
});
