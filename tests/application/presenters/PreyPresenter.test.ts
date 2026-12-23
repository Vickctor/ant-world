import { PreyController } from '@application/controllers/PreyController';
import { type PreyCardRules, PreyPresenter } from '@application/presenters/PreyPresenter';
import type { PreyInfo } from '@application/preyInfo';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const HOUR = 3_600_000;
const prey = (changes: Partial<PreyInfo> = {}): PreyInfo => ({
  ...{ id: 48, kind: 'nymph', doing: 'walking', x: 0, z: 0, leftMs: 1.4 * HOUR },
  ...changes,
});

const RULES: PreyCardRules = {
  rankOf: () => 'easy',
  oddsOf: (_, ants) => (ants < 9 ? 'few' : 'good'),
};

describe('the insect card', () => {
  it('opens on the picked insect, in whole hours, and closes', () => {
    const answers: { Prey: PreyInfo | null } = { Prey: prey() };
    const controller = new PreyController();
    const presenter = new PreyPresenter(fakePort(answers), controller, RULES);
    expect(presenter.getSnapshot().card).toBeNull();
    controller.open(48);
    const first = presenter.getSnapshot();
    expect(first.card).toEqual({
      id: 48,
      kind: 'nymph',
      rank: 'easy',
      doing: 'walking',
      leavesInHours: 2,
    });
    // The same model while nothing it shows changes.
    answers.Prey = prey({ leftMs: 1.3 * HOUR });
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(first);
    answers.Prey = prey({ doing: 'leaving', leftMs: HOUR / 4 });
    presenter.refresh();
    expect(presenter.getSnapshot().card).toMatchObject({ doing: 'leaving', leavesInHours: 0 });
    controller.close();
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it('closes when the insect has left the garden', () => {
    const answers: { Prey: PreyInfo | null } = { Prey: prey() };
    const controller = new PreyController();
    const presenter = new PreyPresenter(fakePort(answers), controller, RULES);
    controller.open(48);
    answers.Prey = null;
    presenter.refresh();
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it("lists the player's squads with their chances, the same list while nothing changes", () => {
    const squad = (slot: number, ants: number, preyId: number | null) => ({
      slot,
      preyId,
      members: Array.from({ length: ants }, (_, k) => k),
      soldiers: 0,
    });
    const answers: { Prey: PreyInfo; Squads: unknown } = {
      Prey: prey(),
      Squads: { squads: [squad(1, 12, null), squad(3, 2, 48)] },
    };
    const controller = new PreyController();
    const presenter = new PreyPresenter(fakePort(answers), controller, RULES);
    controller.open(48);
    const { attackers } = presenter.getSnapshot();
    expect(attackers).toEqual([
      { slot: 1, ants: 12, odds: 'good', hunting: false },
      { slot: 3, ants: 2, odds: 'few', hunting: true },
    ]);
    answers.Prey = prey({ doing: 'resting' });
    presenter.refresh();
    expect(presenter.getSnapshot().attackers).toBe(attackers);
    answers.Squads = { squads: [squad(1, 12, null)] };
    presenter.refresh();
    expect(presenter.getSnapshot().attackers).toHaveLength(1);
  });
});
