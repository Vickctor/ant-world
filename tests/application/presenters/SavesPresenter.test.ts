import type { SaveArchive, SaveCopy, SaveCopyKind } from '@application/ports/SaveArchive';
import { SavesPresenter } from '@application/presenters/SavesPresenter';
import { SavesController } from '@application/saves/SavesController';
import { summarizeSave } from '@application/saves/saveSummary';
import { epochMs, MS_PER_DAY } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it, vi } from 'vitest';
import { sampleSave } from '../../support/saveFixtures';

/** A saved colony: a queen, `workers` workers and `brood` eggs, named. */
function colonySave(workers: number, brood: number, queen = true): SaveGame {
  const base = sampleSave(5);
  const ant = (id: number, caste: 'worker' | 'queen') => ({
    id,
    caste,
    name: `A${id}`,
    bornAt: 0,
    chamber: caste === 'queen' ? 0 : null,
    life: { bites: 0, milkings: 0, fed: 0, firsts: 0 },
    familiar: false,
    leaving: false,
    condition: caste === 'queen' ? 1 : null,
  });
  const ants = [
    ...(queen ? [ant(0, 'queen' as const)] : []),
    ...Array.from({ length: workers }, (_, i) => ant(i + 1, 'worker' as const)),
  ];
  return {
    ...base,
    config: {
      seed: 1,
      difficulty: 'realistic',
      colonyName: 'Mohavár',
      nest: 'ready',
      calendar: { mode: 'real', originMs: 0 },
    },
    world: {
      ...base.world,
      colony: {
        nextAntId: ants.length,
        ants,
        stores: null,
        waste: null,
        brood: {
          cohorts: [{ stage: 'egg', count: brood, progress: 0, startedAt: 0, zone: 0 }],
          layCredit: 0,
          sites: { egg: 0, larva: 0, pupa: 0 },
        },
        hardship: { hunger: 0, thirst: 0 },
        corpses: [],
        departed: [],
      },
    } as unknown as SaveGame['world'],
  };
}

const GAME = colonySave(3, 7);

function copy(kind: SaveCopyKind, id: string, game: SaveGame | null = GAME): SaveCopy {
  return {
    id,
    kind,
    savedAt: epochMs(1_000),
    game,
    problem: game ? null : 'corrupt',
    cause: kind === 'previous' ? 'import' : null,
  };
}

const COPIES: readonly SaveCopy[] = [
  copy('latest', 'ring:3'),
  copy('recent', 'ring:2', null),
  copy('daily', 'daily:2026-12-15'),
  copy('previous', 'previous'),
];

function setup(running: boolean, lastSavedAt = 0) {
  const archive = { list: vi.fn(async () => COPIES) } as unknown as SaveArchive;
  const game = running
    ? {
        saveNow: async () => {},
        stop: () => {},
        resume: () => {},
        current: () => ({ game: GAME, savedAt: epochMs(1) }),
      }
    : null;
  const controller = new SavesController({
    archive,
    game,
    persistence: null,
    onReplaced: () => {},
    onError: () => {},
  });
  const presenter = new SavesPresenter({
    controller,
    lastSavedAt: () => lastSavedAt,
    fellBack: true,
    fellBackShowMs: 5_000,
  });
  return { controller, presenter };
}

describe('summarizeSave', () => {
  it('counts the workers and the young, and tells whether the queen lives', () => {
    expect(summarizeSave(GAME)).toEqual({
      colonyName: 'Mohavár',
      difficulty: 'realistic',
      day: 1,
      workers: 3,
      brood: 7,
      queen: true,
    });
    const later = { ...GAME, time: { ...GAME.time, bioMs: 2.5 * MS_PER_DAY } };
    expect(summarizeSave(later).day).toBe(3);
    expect(summarizeSave(colonySave(2, 0, false))).toMatchObject({ workers: 2, queen: false });
  });
});

describe('SavesPresenter', () => {
  it('offers the daily and previous copies while a colony is played', async () => {
    const { controller, presenter } = setup(true, 1_234);
    expect(presenter.getSnapshot()).toMatchObject({
      running: true,
      copies: null,
      lastSavedAt: 1_234,
      fellBack: true,
      fellBackShowMs: 5_000,
    });
    await controller.open(); // refreshes the page at once, without the scheduler
    const rows = presenter.getSnapshot().copies ?? [];
    expect(rows.map((row) => row.id)).toEqual(['daily:2026-12-15', 'previous']);
    expect(rows[1]).toMatchObject({ cause: 'import', summary: { workers: 3, brood: 7 } });
  });

  it('offers every copy on the restore page, the broken ones without a summary', async () => {
    const { controller, presenter } = setup(false);
    await controller.open();
    const vm = presenter.getSnapshot();
    expect(vm).toMatchObject({ running: false, lastSavedAt: null });
    expect(vm.copies?.map((row) => [row.kind, row.problem, row.summary !== null])).toEqual([
      ['latest', null, true],
      ['recent', 'corrupt', false],
      ['daily', null, true],
      ['previous', null, true],
    ]);
  });

  it('keeps the same view model while nothing changes', async () => {
    const { controller, presenter } = setup(true);
    await controller.open();
    const before = presenter.getSnapshot();
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(before);
  });
});
