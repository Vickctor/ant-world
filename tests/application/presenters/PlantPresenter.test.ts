import { PlantController } from '@application/controllers/PlantController';
import { PlantPresenter } from '@application/presenters/PlantPresenter';
import type { AphidColonyInfo, AphidsInfo, SimulationPort } from '@application/SimulationPort';
import { BARN_PLANT } from '@domain/world/aphidBarn';
import { describe, expect, it } from 'vitest';

const PLANTS = [
  { x: 100, z: 0, radiusMm: 40 },
  { x: -100, z: 0, radiusMm: 30 },
];

const colony = (changes: Partial<AphidColonyInfo>): AphidColonyInfo => ({
  plant: 0,
  count: 30,
  eggs: 0,
  stored: 0,
  honeydewMg: 1.24,
  known: true,
  seen: true,
  seats: new Float32Array(0),
  yieldFactor: 1,
  eaten: false,
  ...changes,
});

function setup(colonies: AphidColonyInfo[], barn: AphidsInfo['barn'] = null) {
  const info: AphidsInfo = { version: 1, colonies, barn };
  const sent: unknown[] = [];
  const port = {
    query: () => info,
    send: (command: unknown) => sent.push(command),
  } as unknown as SimulationPort;
  const controller = new PlantController(PLANTS, port);
  const presenter = new PlantPresenter(port, controller, { simpleWords: false });
  return { info, controller, presenter, sent };
}

describe('the plant card (M4-02b)', () => {
  it('opens on the clicked plant with its aphids and honeydew, and closes beside it', () => {
    const { controller, presenter } = setup([colony({})]);
    expect(controller.at(130, 10)).toBe(0);
    controller.openAt(130, 10);
    expect(presenter.getSnapshot().card).toEqual({
      plant: 0,
      aphids: 30,
      eggs: 0,
      stored: 0,
      honeydewMg: 1.2,
      simple: false,
      yieldMg: 0,
      eatAphids: false,
      barn: null,
    });
    controller.openAt(0, 0);
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it('shows the winter eggs, hides what no scout has seen, and an empty plant as empty', () => {
    const { controller, presenter } = setup([colony({ count: 0, eggs: 14 })]);
    controller.openAt(100, 0);
    expect(presenter.getSnapshot().card).toMatchObject({ aphids: 0, eggs: 14 });
    controller.openAt(-100, 0);
    expect(presenter.getSnapshot().card).toMatchObject({ plant: 1, aphids: 0, eggs: 0, stored: 0 });
    const hidden = setup([colony({ known: false, eggs: 5 })]);
    hidden.controller.openAt(100, 0);
    expect(hidden.presenter.getSnapshot().card).toMatchObject({ aphids: null, eggs: 0, stored: 0 });
  });

  it('tells how far the aphid barn on its stalk stands, on that plant only', () => {
    const barn = { share: 0.414, lumps: new Float32Array(0) };
    const { controller, presenter } = setup([colony({}), colony({ plant: 1 })], barn);
    controller.open(BARN_PLANT);
    expect(presenter.getSnapshot().card).toMatchObject({ plant: BARN_PLANT, barn: 41 });
    controller.open(1 - BARN_PLANT);
    expect(presenter.getSnapshot().card).toMatchObject({ barn: null });
  });

  it('sends the open plant’s eating choice (M10-05)', () => {
    const { controller, sent } = setup([colony({})]);
    controller.setEating(true);
    expect(sent).toEqual([]);
    controller.open(1);
    controller.setEating(true);
    expect(sent).toEqual([{ type: 'SetAphidEating', plant: 1, on: true }]);
  });
});
