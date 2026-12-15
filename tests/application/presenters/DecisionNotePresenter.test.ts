import type { OccasionLimits } from '@application/notes/noteOccasions';
import { DecisionNotePresenter } from '@application/presenters/DecisionNotePresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { WeatherKind } from '@domain/climate/Weather';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;
const LIMITS: OccasionLimits = {
  rain: { withinHours: 2 },
  protein: { below: 35, minLarvae: 5, larvaePerWorker: 0.2, recoverAt: 50 },
  waste: { below: 35, recoverAt: 75 },
  shelter: ['rain'],
};
const TIMING = { showMs: 120_000, gapMs: HOUR };

/** A port with a garden, its weather, meters, larvae and workers, and a shift on demand. */
function setup() {
  const world = {
    wallMs: 0,
    worldMs: 10 * HOUR,
    raining: false,
    forecast: ['clear', 'clear', 'clear'] as WeatherKind[],
    protein: 80,
    cleanliness: 90,
    larvae: 10,
    workers: 20,
    shift: null as { option: string } | null,
  };
  const sent: Command[] = [];
  const port = {
    query: (query: Query) => {
      switch (query.type) {
        case 'Time':
          return { wallMs: world.wallMs, worldMs: world.worldMs };
        case 'Weather':
          return { sheltering: world.raining, forecast: world.forecast };
        case 'Needs':
          return { protein: { level: world.protein }, cleanliness: { level: world.cleanliness } };
        case 'Brood':
          return { larvae: world.larvae };
        case 'Colony':
          return { ants: new Array(world.workers).fill({ caste: 'worker' }) };
        case 'Directives':
          return { shift: world.shift };
        default:
          return null;
      }
    },
    send: (command: Command) => {
      sent.push(command);
      return true;
    },
  } as unknown as SimulationPort;
  const quiet = { notesOn: true, busy: false };
  const presenter = new DecisionNotePresenter(port, LIMITS, TIMING, quiet);
  const note = () => {
    presenter.refresh();
    return presenter.getSnapshot().note;
  };
  return { world, sent, quiet, presenter, note };
}

describe('DecisionNotePresenter', () => {
  it('asks nothing while all is well', () => {
    expect(setup().note()).toBeNull();
  });

  it('asks when rain is coming, with its three answers', () => {
    const { world, note } = setup();
    world.forecast = ['overcast', 'rain', 'rain'];
    expect(note()).toEqual({
      key: 1,
      occasion: 'rain',
      options: ['gatherBeforeRain', 'homeBeforeRain', 'tendBeforeRain'],
    });
  });

  it('asks about protein only with many larvae, and about waste when the nest is dirty', () => {
    const few = setup();
    few.world.protein = 20;
    few.world.larvae = 3;
    expect(few.note()).toBeNull();
    const many = setup();
    many.world.protein = 20;
    expect(many.note()?.options).toEqual(['seekProtein', 'aphidsWait']);
    const dirty = setup();
    dirty.world.cleanliness = 30;
    expect(dirty.note()?.options).toEqual(['cleanMore']);
  });

  it('sends the answer and puts the note away', () => {
    const { world, sent, presenter, note } = setup();
    world.protein = 20;
    note();
    presenter.choose('seekProtein');
    expect(sent).toEqual([{ type: 'ChooseNote', option: 'seekProtein' }]);
    expect(presenter.getSnapshot().note).toBeNull();
    // Only the note's own answers.
    presenter.choose('cleanMore');
    expect(sent).toHaveLength(1);
  });

  it('goes unanswered after two minutes, and nothing is sent', () => {
    const { world, sent, note } = setup();
    world.protein = 20;
    expect(note()).not.toBeNull();
    world.wallMs += TIMING.showMs - 1;
    expect(note()).not.toBeNull();
    world.wallMs += 1;
    expect(note()).toBeNull();
    expect(sent).toEqual([]);
  });

  it('asks an occasion once, and again only after it was over, an hour after the last note', () => {
    const { world, presenter, note } = setup();
    world.cleanliness = 30;
    expect(note()?.key).toBe(1);
    presenter.dismiss();
    world.worldMs += 2 * HOUR;
    expect(note()).toBeNull();
    // Between the two levels: not over yet.
    world.cleanliness = 60;
    note();
    world.cleanliness = 30;
    expect(note()).toBeNull();
    world.cleanliness = 80;
    note();
    world.cleanliness = 30;
    expect(note()?.key).toBe(2);
  });

  it('keeps an hour of garden time between notes, and shows one at a time', () => {
    const { world, presenter, note } = setup();
    world.cleanliness = 30;
    world.protein = 20;
    expect(note()?.occasion).toBe('protein');
    presenter.dismiss();
    expect(note()).toBeNull();
    world.worldMs += HOUR - 1;
    expect(note()).toBeNull();
    world.worldMs += 1;
    expect(note()?.occasion).toBe('waste');
  });

  it('puts a note away whose occasion is over', () => {
    const { world, note } = setup();
    world.forecast = ['rain', 'rain'];
    expect(note()?.occasion).toBe('rain');
    world.raining = true;
    expect(note()).toBeNull();
  });

  it('is quiet while a shift runs, a catch-up or its summary is on, or the notes are off', () => {
    const { world, quiet, note } = setup();
    world.protein = 20;
    world.shift = { option: 'cleanMore' };
    expect(note()).toBeNull();
    world.shift = null;
    quiet.busy = true;
    expect(note()).toBeNull();
    quiet.busy = false;
    quiet.notesOn = false;
    expect(note()).toBeNull();
    quiet.notesOn = true;
    expect(note()?.occasion).toBe('protein');
    // Switched off while it shows: it goes.
    quiet.notesOn = false;
    expect(note()).toBeNull();
  });

  it('asks nothing without a garden or a colony', () => {
    const { world, note } = setup();
    world.protein = 20;
    world.workers = 0;
    expect(note()).toBeNull();
  });
});
