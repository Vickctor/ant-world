import { type BioMs, epochMs, simMs } from '@domain/core/units';
import type { Rule, RuleContext } from '@domain/rules/Rule';
import { RuleSystem } from '@domain/rules/RuleSystem';
import type { SimState } from '@domain/sim/SimState';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS, ECONOMY_PERIOD_MS } from '@domain/sim/timing';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { POLICIES, SPECIES } from '../../support/ruleFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

function recorder(id: string, log: string[]): Rule & { readonly dts: number[] } {
  const dts: number[] = [];
  return {
    id,
    dts,
    apply(context: RuleContext, dtBio: BioMs) {
      expect(context.species).toBe(SPECIES);
      log.push(id);
      dts.push(dtBio);
    },
  };
}

function runTicks(scheduler: SystemScheduler, state: SimState, ticks: number, bioScale = 1) {
  const sink = new RecordingSink();
  for (let i = 0; i < ticks; i++) {
    state.clock.advance(simMs(BASE_STEP_MS), bioScale, epochMs(0));
    scheduler.run(state, sink);
  }
}

describe('RuleSystem', () => {
  it('runs its rules in order once a second with the biological time since', () => {
    const log: string[] = [];
    const first = recorder('first', log);
    const second = recorder('second', log);
    const system = new RuleSystem([first, second], SPECIES, POLICIES.normal);
    expect(system.periodMs).toBe(ECONOMY_PERIOD_MS);
    const scheduler = new SystemScheduler([system], BASE_STEP_MS);
    const state = { ...createState(1), colony: testColony() };
    runTicks(scheduler, state, (3 * ECONOMY_PERIOD_MS) / BASE_STEP_MS, 100);
    expect(log).toEqual(['first', 'second', 'first', 'second', 'first', 'second']);
    expect(first.dts).toEqual([100_000, 100_000, 100_000]);
  });

  it('waits while there is no colony', () => {
    const log: string[] = [];
    const system = new RuleSystem([recorder('rule', log)], SPECIES, POLICIES.normal);
    const scheduler = new SystemScheduler([system], BASE_STEP_MS);
    runTicks(scheduler, createState(1), (2 * ECONOMY_PERIOD_MS) / BASE_STEP_MS);
    expect(log).toEqual([]);
  });
});
