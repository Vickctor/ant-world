import { ObservationsPresenter } from '@application/presenters/ObservationsPresenter';
import type { ObservationsInfo } from '@application/queries/observationAnswers';
import type { SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

function setup(first: ObservationsInfo | null) {
  let info = first;
  const sent: Command[] = [];
  let rejected: ((event: { command: string; reason: string }) => void) | null = null;
  const port = {
    send: (command: Command) => sent.push(command),
    query: () => info,
    on: (_type: string, handler: (event: { command: string; reason: string }) => void) => {
      rejected = handler;
      return () => {};
    },
  } as unknown as SimulationPort;
  const presenter = new ObservationsPresenter(port, 15);
  presenter.refresh();
  return {
    presenter,
    sent,
    set: (next: ObservationsInfo) => {
      info = next;
      presenter.refresh();
    },
    reject: (reason: string) => rejected?.({ command: 'SwapObservation', reason }),
  };
}

const INFO: ObservationsInfo = {
  places: [
    { id: 'rest', waits: false },
    { id: null, waits: true },
    { id: 'scout', waits: false },
  ],
  made: [
    { id: 'doze', worldMs: 60_000 },
    { id: 'feedQueen', worldMs: 120_000 },
  ],
  unseen: 1,
  swapped: false,
};

describe('ObservationsPresenter', () => {
  it('lays out the places, and the made ones newest first with the new one marked', () => {
    const { presenter } = setup(INFO);
    const vm = presenter.getSnapshot();
    expect(vm.places).toEqual([
      { slot: 0, id: 'rest', waits: false },
      { slot: 1, id: null, waits: true },
      { slot: 2, id: 'scout', waits: false },
    ]);
    expect(vm.made.map((made) => [made.id, made.fresh])).toEqual([
      ['feedQueen', true],
      ['doze', false],
    ]);
    expect(vm.total).toBe(15);
    expect(vm.unseen).toBe(1);
  });

  it('is empty without a colony', () => {
    const { presenter } = setup(null);
    expect(presenter.getSnapshot().places).toEqual([]);
  });

  it('tells the model the page was read, once there is something new', () => {
    const { presenter, sent, set } = setup(INFO);
    presenter.see();
    expect(sent).toEqual([{ type: 'SeeObservations' }]);
    set({ ...INFO, unseen: 0 });
    presenter.see();
    expect(sent).toHaveLength(1);
  });

  it('asks for a swap, and says why one was refused', () => {
    const { presenter, sent, reject } = setup(INFO);
    presenter.swap(2);
    expect(sent).toEqual([{ type: 'SwapObservation', slot: 2 }]);
    reject('too-many');
    expect(presenter.getSnapshot().refusal).toBe('used');
    presenter.swap(0);
    expect(presenter.getSnapshot().refusal).toBeNull();
    reject('no-change');
    expect(presenter.getSnapshot().refusal).toBe('none');
  });
});
