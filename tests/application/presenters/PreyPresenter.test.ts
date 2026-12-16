import { PreyController } from '@application/controllers/PreyController';
import { PreyPresenter } from '@application/presenters/PreyPresenter';
import type { PreyInfo } from '@application/preyInfo';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const HOUR = 3_600_000;
const prey = (changes: Partial<PreyInfo> = {}): PreyInfo => ({
  ...{ id: 48, kind: 'nymph', doing: 'walking', x: 0, z: 0, leftMs: 1.4 * HOUR },
  ...changes,
});

describe('the insect card', () => {
  it('opens on the picked insect, in whole hours, and closes', () => {
    const answers: { Prey: PreyInfo | null } = { Prey: prey() };
    const controller = new PreyController();
    const presenter = new PreyPresenter(fakePort(answers), controller, () => 'easy');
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
    const presenter = new PreyPresenter(fakePort(answers), controller, () => 'easy');
    controller.open(48);
    answers.Prey = null;
    presenter.refresh();
    expect(presenter.getSnapshot().card).toBeNull();
  });
});
