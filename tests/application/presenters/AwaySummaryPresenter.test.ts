import { AwaySummaryPresenter } from '@application/presenters/AwaySummaryPresenter';
import { ColonyClosingPresenter } from '@application/presenters/ColonyClosingPresenter';
import type { ColonyLifeInfo } from '@application/queries/journalAnswers';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { absence } from '../../support/absenceFixtures';

/** A port that holds a summary, marks it read a tick after the command, and a colony's life. */
function setup() {
  const world: { record: AbsenceRecord | null; life: ColonyLifeInfo | null } = {
    record: null,
    life: null,
  };
  const sent: Command[] = [];
  const port = {
    query: (query: Query) => {
      if (query.type === 'Absence') return world.record;
      if (query.type === 'ColonyLife') return world.life && { ...world.life };
      return null;
    },
    send: (command: Command) => sent.push(command),
  } as unknown as SimulationPort;
  const catchUp = { busy: false };
  const recalled: number[][] = [];
  const presenter = new AwaySummaryPresenter(port, catchUp, {
    recall: (ids) => recalled.push([...ids]),
  });
  /** The command reaches the model at the next tick. */
  const tick = () => {
    if (sent.length > 0 && world.record) world.record = { ...world.record, seen: true };
    sent.length = 0;
  };
  return { world, sent, catchUp, recalled, presenter, port, tick };
}

describe('AwaySummaryPresenter', () => {
  it('opens a summary the player has not read, once the catch-up is done', () => {
    const { world, catchUp, presenter } = setup();
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: null, open: false });
    world.record = absence();
    catchUp.busy = true;
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: world.record, open: false });
    catchUp.busy = false;
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: world.record, open: true });
  });

  it('closes it for good: the model hears it once, then the familiar ants’ news comes', () => {
    const { world, sent, recalled, presenter, tick } = setup();
    world.record = absence({ familiar: [7, 9] });
    presenter.refresh();
    presenter.close();
    expect(sent).toEqual([{ type: 'SeeAbsence' }]);
    expect(recalled).toEqual([[7, 9]]);
    // Before the tick the model still holds it unread: it stays closed.
    presenter.refresh();
    expect(presenter.getSnapshot().open).toBe(false);
    presenter.close();
    expect(sent).toHaveLength(1);
    tick();
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: world.record, open: false });
  });

  it('keeps the read one for the journal’s page, and tells nothing twice', () => {
    const { world, sent, recalled, presenter, tick } = setup();
    world.record = absence();
    presenter.refresh();
    presenter.close();
    tick();
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: world.record, open: false });
    sent.length = 0;
    presenter.close();
    expect(presenter.getSnapshot().open).toBe(false);
    expect(sent).toEqual([]);
    expect(recalled).toHaveLength(1);
  });

  it('shows a new summary that replaces the read one', () => {
    const { world, presenter, tick } = setup();
    world.record = absence();
    presenter.refresh();
    presenter.close();
    tick();
    world.record = absence({ fromWall: 1_900_000_000_000, toWall: 1_900_003_600_000 });
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ record: world.record, open: true });
  });
});

describe('ColonyClosingPresenter', () => {
  it('shows the colony’s life once no ant is left, and keeps that page', () => {
    const { world, port } = setup();
    const closing = new ColonyClosingPresenter(port);
    closing.refresh();
    expect(closing.getSnapshot().life).toBeNull();
    const life = { name: 'Lóhere', day: 40, peakWorkers: 30, hatched: 25, remembered: [] };
    world.life = { ...life, ended: false, queenless: false };
    closing.refresh();
    expect(closing.getSnapshot().life).toBeNull();
    world.life = { ...life, ended: true, queenless: false };
    closing.refresh();
    const page = closing.getSnapshot();
    expect(page.life).toEqual(world.life);
    closing.refresh();
    expect(closing.getSnapshot()).toBe(page);
  });
});
