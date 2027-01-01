import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { EventBus } from '@domain/core/EventBus';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { MS_PER_DAY } from '@domain/core/units';
import { Chronicle } from '@domain/journal/Chronicle';
import { Metabolism } from '@domain/rules/Metabolism';
import { RuleSystem } from '@domain/rules/RuleSystem';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { GameClock } from '@domain/time/GameClock';
import type { GamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { POLICIES, SPECIES } from '../../support/ruleFixtures';
import { testCommandHandlers, wallAt } from '../../support/testSimulation';

const SCALE: NeedsScale = {
  fullBioDays: 40,
  lowBelow: 35,
  criticalBelow: 15,
  humidity: { dry: 0.15, moist: 0.35 },
  cleanliness: { dirtyMgPerAnt: 0.4 },
};

/** A game without a colony, or with the starting one, its stores and its metabolism. */
function setup(phase: GamePhase, withColony = false) {
  const events = new EventBus();
  const simulation = new Simulation({
    state: {
      config: {
        seed: 1,
        difficulty: 'normal',
        colonyName: '',
        nest: 'ready',
        calendar: { mode: 'real', originMs: 0 },
      },
      clock: new GameClock(),
      time: new TimeController(phase),
      rng: new RngStreams(new SeededRng(1)),
      nest: null,
      colony: withColony ? testColony() : null,
      food: null,
      aphids: null,
      labor: null,
      shares: null,
      temporary: null,
      squads: null,
      trails: null,
      prey: null,
      sight: null,
      marks: null,
      grounds: null,
      digging: null,
      mound: null,
      zones: null,
      weather: null,
      story: null,
      webs: null,
      wilds: null,
      ...{ birds: null, ambushes: null, ladybirds: null },
      works: null,
      moisture: null,
      day: null,
      season: null,
      chronicle: new Chronicle(),
      progress: null,
      ...{ observations: null, sightings: null },
      missions: null,
      year: null,
      flight: null,
    },
    scheduler: new SystemScheduler(
      withColony ? [new RuleSystem([new Metabolism()], SPECIES, POLICIES.normal)] : [],
      BASE_STEP_MS,
    ),
    commands: new CommandProcessor(testCommandHandlers()),
    events,
  });
  const port = new LocalSimulationPort(simulation, events, {
    needs: new NeedsEvaluator(SPECIES, SCALE),
  });
  return { port, hud: new HudPresenter(port) };
}

/** A full store meter, lasting two days (with its store, whole mg, beside it; M5-02g). */
const STORE = { level: 100, status: 'ok', minutesLeft: 2 * 24 * 60, wasteTenthsMg: 0 } as const;

describe('HudPresenter', () => {
  it('shows the phase, the colony day and the accelerated stamp during founding', () => {
    const { hud } = setup('founding');
    expect(hud.getSnapshot()).toEqual({
      colonyName: '',
      difficulty: 'normal',
      phase: 'founding',
      colonyDay: 1,
      accelerated: true,
      bioScale: 200,
      needs: [],
      weather: null,
      census: null,
      season: null,
    });
  });

  it('does not mark the normal tempo as accelerated', () => {
    const { hud } = setup('established');
    expect(hud.getSnapshot().accelerated).toBe(false);
  });

  it('counts colony days from biological time', () => {
    const { port, hud } = setup('established');
    port.send({ type: 'DebugSetBioScale', scale: 10_000 });
    // One biological day at ×10 000 is 8.64 s of motion time: 432 steps.
    const steps = Math.ceil(MS_PER_DAY / 10_000 / BASE_STEP_MS);
    for (let tick = 1; tick <= steps; tick++) {
      port.step(wallAt(tick));
    }
    hud.refresh();
    expect(hud.getSnapshot().colonyDay).toBe(2);
  });

  it('shows the five meters, with the real time the stores last', () => {
    const { hud } = setup('established', true);
    // The starting reserve: 40 biological days, two real days at ×20.
    expect(hud.getSnapshot().needs).toEqual([
      { ...STORE, kind: 'sugar', storeMg: 18 },
      { ...STORE, kind: 'protein', storeMg: 2 },
      { ...STORE, kind: 'water', storeMg: 32 },
      // Without a garden the soil does not dry out.
      {
        kind: 'humidity',
        level: 100,
        status: 'ok',
        minutesLeft: null,
        wasteTenthsMg: 0,
        storeMg: null,
      },
      // A clean nest.
      {
        kind: 'cleanliness',
        level: 100,
        status: 'ok',
        minutesLeft: null,
        wasteTenthsMg: 0,
        storeMg: null,
      },
    ]);
  });

  it('lets the meters fall as the colony eats, and warns', () => {
    const { port, hud } = setup('established', true);
    port.send({ type: 'DebugSetBioScale', scale: 10_000 });
    // 28 biological days at ×10 000: 241.92 s of motion time.
    const steps = Math.ceil((28 * MS_PER_DAY) / 10_000 / BASE_STEP_MS);
    for (let tick = 1; tick <= steps; tick++) port.step(wallAt(tick));
    hud.refresh();
    const [sugar, protein] = hud.getSnapshot().needs;
    expect(sugar).toMatchObject({ kind: 'sugar', level: 30, status: 'low' });
    expect(protein?.level).toBe(30);
    // 12 biological days left at ×10 000: under two minutes.
    expect(sugar?.minutesLeft).toBe(2);
  });

  it('shows the nest’s cleanliness, with the waste waiting in it (M1-10)', () => {
    const { port, hud } = setup('established', true);
    port.send({ type: 'DebugAddWaste', mg: 1.26 });
    port.step(wallAt(1));
    hud.refresh();
    const cleanliness = hud.getSnapshot().needs.at(-1);
    // Thirteen ants, dirty at 0.4 mg each: 1.26 mg is about a quarter of the way.
    expect(cleanliness).toMatchObject({ kind: 'cleanliness', level: 76, wasteTenthsMg: 13 });
    expect(cleanliness?.minutesLeft).toBeNull();
  });

  it('counts the colony’s adults and young by stage (M2-01)', () => {
    const { port, hud } = setup('established', true);
    expect(hud.getSnapshot().census).toMatchObject({ ants: 13, eggs: 0, larvae: 0, pupae: 0 });
    const before = hud.getSnapshot().census;
    port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 3 });
    port.send({ type: 'DebugAddBrood', stage: 'egg', count: 2 });
    port.step(wallAt(1));
    hud.refresh();
    expect(hud.getSnapshot().census).toMatchObject({ ants: 13, eggs: 2, larvae: 0, pupae: 3 });
    const after = hud.getSnapshot().census;
    expect(after).not.toBe(before);
    port.step(wallAt(2));
    hud.refresh();
    expect(hud.getSnapshot().census).toBe(after);
  });

  it('keeps the meter list while the meters stay the same', () => {
    const { port, hud } = setup('established', true);
    const before = hud.getSnapshot().needs;
    port.step(wallAt(1));
    hud.refresh();
    expect(hud.getSnapshot().needs).toBe(before);
  });

  it('notifies subscribers only when the view model changed', () => {
    const { port, hud } = setup('established');
    let notifications = 0;
    hud.subscribe(() => notifications++);
    const before = hud.getSnapshot();

    port.step(wallAt(1));
    hud.refresh();
    expect(notifications).toBe(0);
    expect(hud.getSnapshot()).toBe(before);

    port.send({ type: 'DebugSetPhase', phase: 'founding' });
    port.step(wallAt(2));
    hud.refresh();
    expect(notifications).toBe(1);
    expect(hud.getSnapshot().phase).toBe('founding');
  });

  it('stops notifying after unsubscribe', () => {
    const { port, hud } = setup('established');
    let notifications = 0;
    const off = hud.subscribe(() => notifications++);
    off();
    port.send({ type: 'DebugSetPhase', phase: 'founding' });
    port.step(wallAt(1));
    hud.refresh();
    expect(notifications).toBe(0);
  });
});
