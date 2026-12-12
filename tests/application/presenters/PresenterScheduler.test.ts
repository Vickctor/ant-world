import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { describe, expect, it } from 'vitest';

describe('PresenterScheduler', () => {
  it('refreshes at most four times a second, however many frames there are', () => {
    const scheduler = new PresenterScheduler();
    let refreshes = 0;
    scheduler.add({ refresh: () => refreshes++ });

    // Two seconds at 120 fps.
    for (let frame = 0; frame < 240; frame++) {
      scheduler.onFrame(frame * (1_000 / 120));
    }
    expect(refreshes).toBe(8);
  });

  it('refreshes on the very first frame', () => {
    const scheduler = new PresenterScheduler();
    let refreshes = 0;
    scheduler.add({ refresh: () => refreshes++ });
    scheduler.onFrame(0);
    expect(refreshes).toBe(1);
  });

  it('refreshes every presenter in registration order', () => {
    const scheduler = new PresenterScheduler();
    const order: string[] = [];
    scheduler.add({ refresh: () => order.push('hud') });
    scheduler.add({ refresh: () => order.push('debug') });
    scheduler.refreshNow();
    expect(order).toEqual(['hud', 'debug']);
  });
});
