import { MissionsPresenter } from '@application/presenters/MissionsPresenter';
import { MissionAnswers } from '@application/queries/missionAnswers';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import { ColonyProjects } from '@domain/projects/ColonyProjects';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const MINUTE = 60_000;

function setup() {
  const log = new MissionLog(NO_MISSIONS, 12);
  const answers = new MissionAnswers();
  const projects = new ColonyProjects();
  const garden = { now: 0 };
  const sent: Command[] = [];
  let reject: ((event: DomainEvent) => void) | null = null;
  const port = {
    query: () => answers.info(log, projects, garden.now),
    send: (command: Command) => void sent.push(command),
    on: (_type: string, listener: (event: DomainEvent) => void) => {
      reject = listener;
      return () => {
        reject = null;
      };
    },
  } as unknown as SimulationPort;
  const missions = new MissionsPresenter(port);
  const model = () => {
    missions.refresh();
    return missions.getSnapshot();
  };
  const refuse = (reason: 'too-many' | 'no-change') =>
    reject?.({ type: 'CommandRejected', command: 'SwapMission', reason });
  return { log, garden, sent, missions, model, refuse };
}

describe('MissionsPresenter', () => {
  it('shows the three places, each with its kind, goal and reward', () => {
    const { log, model } = setup();
    log.open(0, 'killTwo');
    log.move(0, 1, null);
    const [hunt, squad] = model().places;
    expect(hunt).toMatchObject({ kind: 'hunt', waitMin: 0 });
    expect(hunt?.open).toEqual({
      id: 'killTwo',
      count: 1,
      goal: 2,
      reward: { give: 'food', food: 'bilberry' },
      running: null,
    });
    expect(squad).toMatchObject({ kind: 'squad', open: null });
    expect(model()).toBe(model());
  });

  it('marks the done ones new until they are seen, and counts down to the next', () => {
    const { log, garden, sent, missions, model } = setup();
    log.open(0, 'killTwo');
    log.finish(0, 0, 30 * MINUTE);
    garden.now = 9.5 * MINUTE;
    expect(model()).toMatchObject({ unseen: 1, recent: [{ id: 'killTwo', fresh: true }] });
    expect(model().places[0]?.waitMin).toBe(21);
    missions.see();
    expect(sent).toEqual([{ type: 'SeeMissions' }]);
    log.see();
    expect(model()).toMatchObject({ unseen: 0, recent: [{ fresh: false }] });
    missions.see();
    expect(sent).toHaveLength(1);
  });

  it('tells why a swap was refused', () => {
    const { log, sent, missions, model, refuse } = setup();
    log.open(1, 'haulLoads');
    log.swap(1, 'longGuard', 0);
    expect(model().swapMin).toBe(60);
    missions.swap(1);
    expect(sent).toEqual([{ type: 'SwapMission', slot: 1 }]);
    refuse('too-many');
    expect(model().refusal).toBe('soon');
    refuse('no-change');
    expect(model().refusal).toBe('none');
    missions.dispose();
  });
});
