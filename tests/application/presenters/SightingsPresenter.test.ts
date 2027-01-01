import { SightingsPresenter } from '@application/presenters/SightingsPresenter';
import type { SightingsInfo } from '@application/queries/journalTaskAnswers';
import type { SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

function setUp(start: SightingsInfo | null) {
  const world = { info: start, wallMs: 0, sent: [] as Command[], quiet: { busy: false } };
  const answers: Record<string, () => unknown> = {
    Sightings: () => world.info,
    Time: () => ({ wallMs: world.wallMs }),
    Game: () => ({ difficulty: 'normal' }),
    Stamps: () => ({ sinceWorldMs: 0 }),
  };
  const port = {
    query: ({ type }: { type: string }) => answers[type]?.(),
    send: (command: Command) => void world.sent.push(command),
  } as unknown as SimulationPort;
  return {
    world,
    presenter: new SightingsPresenter(port, 5_000, world.quiet, { simpleWords: false }),
  };
}

const ROBIN = { id: 'robin', worldMs: 60_000 } as const;
const TOAD = { id: 'toad', worldMs: 120_000 } as const;

describe('SightingsPresenter (MV-06)', () => {
  it('tells the model of a new one once, and of none without a colony', () => {
    const { world, presenter } = setUp({ made: [ROBIN], unseen: 0 });
    presenter.note('robin');
    presenter.note('toad');
    presenter.note('toad');
    expect(world.sent).toEqual([{ type: 'NoteSighting', id: 'toad' }]);
    const none = setUp(null);
    none.presenter.note('toad');
    expect(none.world.sent).toEqual([]);
  });

  it('lays out the page: the seen, the new and the empty places', () => {
    const { presenter } = setUp({ made: [ROBIN, TOAD], unseen: 1 });
    presenter.refresh();
    const vm = presenter.getSnapshot();
    expect([vm.made, vm.total, vm.unseen]).toEqual([2, 29, 1]);
    const place = (id: string) => vm.animals.find((one) => one.id === id);
    expect(place('robin')).toEqual({ id: 'robin', worldMs: 60_000, fresh: false });
    expect(place('toad')).toMatchObject({ fresh: true });
    expect(place('lizard')).toEqual({ id: 'lizard', worldMs: null, fresh: false });
    expect(vm.notice).toBeNull();
  });

  it('shows a note on a new one for a while, and none over a summary', () => {
    const { world, presenter } = setUp({ made: [ROBIN], unseen: 0 });
    world.quiet.busy = true;
    world.info = { made: [ROBIN, TOAD], unseen: 1 };
    presenter.refresh();
    expect(presenter.getSnapshot().notice).toBeNull();
    world.quiet.busy = false;
    presenter.refresh();
    expect(presenter.getSnapshot().notice?.id).toBe('toad');
    world.wallMs = 5_000;
    presenter.refresh();
    expect(presenter.getSnapshot().notice).toBeNull();
  });

  it('reads the page, which puts the note away', () => {
    const { world, presenter } = setUp({ made: [], unseen: 0 });
    world.info = { made: [TOAD], unseen: 1 };
    presenter.refresh();
    presenter.see();
    expect(world.sent).toEqual([{ type: 'SeeSightings' }]);
    world.info = { made: [TOAD], unseen: 0 };
    presenter.refresh();
    expect(presenter.getSnapshot()).toMatchObject({ unseen: 0, notice: null });
  });
});
