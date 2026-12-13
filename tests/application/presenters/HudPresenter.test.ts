import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { EventBus } from '@domain/core/EventBus';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { MS_PER_DAY } from '@domain/core/units';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { GameClock } from '@domain/time/GameClock';
import type { GamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { describe, expect, it } from 'vitest';
import { testCommandHandlers, wallAt } from '../../support/testSimulation';

function setup(phase: GamePhase) {
  const events = new EventBus();
  const simulation = new Simulation({
    state: {
      config: { seed: 1 },
      clock: new GameClock(),
      time: new TimeController(phase),
      rng: new RngStreams(new SeededRng(1)),
      nest: null,
      colony: null,
    },
    scheduler: new SystemScheduler([], BASE_STEP_MS),
    commands: new CommandProcessor(testCommandHandlers()),
    events,
  });
  const port = new LocalSimulationPort(simulation, events);
  return { port, hud: new HudPresenter(port) };
}

describe('HudPresenter', () => {
  it('shows the phase, the colony day and the accelerated stamp during founding', () => {
    const { hud } = setup('founding');
    expect(hud.getSnapshot()).toEqual({
      phase: 'founding',
      colonyDay: 1,
      accelerated: true,
      bioScale: 200,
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
