import { GuideController } from '@application/guide/GuideController';
import type { GuideProgress } from '@application/ports/SettingsStore';
import { GuidePresenter } from '@application/presenters/GuidePresenter';
import { GUIDE_TASKS, GUIDE_TRACKS, type GuideTrack } from '@content/guide';
import { HU_GUIDE } from '@ui/i18n/huGuide';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

function keeper(guideSeen = false) {
  return {
    guide: null as GuideProgress | null,
    guideSeen,
    setGuide(guide: GuideProgress | null, seen: boolean) {
      this.guide = guide;
      this.guideSeen = seen;
    },
  };
}

function start(answers: Record<string, unknown> = {}, seen = false) {
  const store = keeper(seen);
  const world: Record<string, unknown> = {
    Season: { season: 'summer' },
    Time: { phase: 'established' },
    Game: { difficulty: 'normal' },
    ...answers,
  };
  const eyes = { view: 'garden' as 'garden' | 'slice', picked: null as number | null, pace: 1 };
  const guide = new GuideController(store);
  const presenter = new GuidePresenter(
    fakePort(world),
    guide,
    {
      view: () => eyes.view,
      picked: () => eyes.picked,
      pace: () => eyes.pace,
    },
    { simpleWords: false },
  );
  /** Turns to the note `id`. */
  const turnTo = (id: string) => {
    while (presenter.getSnapshot().note !== id) guide.next();
  };
  return { store, world, eyes, guide, presenter, turnTo, now: () => presenter.getSnapshot() };
}

describe('the guided introduction (M11-01)', () => {
  it('greets the player of a new colony once the season is known', () => {
    const { world, guide, presenter, now } = start({ Season: null });
    guide.greet();
    presenter.refresh();
    expect(now().note).toBeNull();
    world.Season = { season: 'summer' };
    presenter.refresh();
    expect(now()).toMatchObject({ note: 'welcome', number: 1, count: 13, task: null });
  });

  it('follows the season, and the founding', () => {
    const first = (answers: Record<string, unknown>) => {
      const { guide, presenter, now } = start(answers);
      guide.greet();
      presenter.refresh();
      return now().note;
    };
    expect(first({ Season: { season: 'winter' } })).toBe('winterWelcome');
    expect(first({ Season: { season: 'spring' } })).toBe('springWelcome');
    expect(first({ Season: { season: 'autumn' } })).toBe('autumnWelcome');
    expect(first({ Time: { phase: 'landing' } })).toBe('foundingWelcome');
  });

  it('leaves alone who had it, until they ask for it', () => {
    const { guide, presenter, now } = start({}, true);
    guide.greet();
    presenter.refresh();
    expect(now().note).toBeNull();
    guide.ask();
    expect(now().note).toBe('welcome');
  });

  it('sees what the player does, and turns only on their wish', () => {
    const { eyes, guide, presenter, turnTo, now } = start();
    guide.ask();
    turnTo('nest');
    presenter.refresh();
    expect(now()).toMatchObject({ task: 'seeNest', done: false });
    eyes.view = 'slice';
    presenter.refresh();
    expect(now()).toMatchObject({ note: 'nest', done: true });
    eyes.view = 'garden';
    presenter.refresh();
    expect(now().done).toBe(true);
    guide.next();
    expect(now()).toMatchObject({ note: 'ant', done: false });
    eyes.picked = 4;
    presenter.refresh();
    expect(now().done).toBe(true);
  });

  it('hears the orders and the pages opened', () => {
    const { guide, turnTo, now } = start();
    guide.ask();
    turnTo('food');
    guide.did('assign');
    guide.sent({ type: 'MarkSurface', kind: 'avoid', x: 0, z: 0, radiusMm: 50 });
    expect(now().done).toBe(false);
    guide.sent({ type: 'MarkSurface', kind: 'gather', x: 0, z: 0, radiusMm: 50 });
    expect(now().done).toBe(true);
    guide.next();
    guide.sent({ type: 'AssignWorkers', kind: 'dig', count: 2 });
    expect(now()).toMatchObject({ note: 'crew', done: true });
  });

  it('takes another speed for the change, whatever it was', () => {
    const { eyes, guide, presenter, turnTo, now } = start();
    eyes.pace = 5;
    guide.ask();
    turnTo('speed');
    presenter.refresh();
    expect(now().done).toBe(false);
    eyes.pace = 0;
    presenter.refresh();
    expect(now().done).toBe(true);
  });

  it('keeps its place on the device, and is over after the last note', () => {
    const { store, guide, turnTo, now } = start();
    guide.ask();
    turnTo('ready');
    expect(store.guide).toEqual({ track: 'summer', note: 12 });
    guide.next();
    expect(now().note).toBeNull();
    expect(store).toMatchObject({ guide: null, guideSeen: true });
  });

  it('has a text for every note, and a task for what the text asks', () => {
    for (const track of Object.keys(GUIDE_TRACKS) as GuideTrack[]) {
      const notes = GUIDE_TRACKS[track];
      expect(new Set<string>(notes).size).toBe(notes.length);
      for (const note of notes) {
        expect(HU_GUIDE.note[note].simple.length).toBeLessThan(140);
        expect(HU_GUIDE.note[note].full.length).toBeLessThan(260);
        expect(GUIDE_TASKS).toHaveProperty(note);
      }
    }
  });
});
