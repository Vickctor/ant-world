import { SettingsController } from '@application/controllers/SettingsController';
import type { DeviceSettings, SettingsStore } from '@application/ports/SettingsStore';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import type { DayInfo, Query, SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const SOUND = {
  music: 0.6,
  effects: 0.7,
  muted: false,
  calmMotion: false,
  sparing: true,
  forestNewsRead: false,
  minimapOpen: true,
} as const;
/** What of it the settings page shows. */
const { forestNewsRead: _, minimapOpen: __, ...SHOWN } = SOUND;

/** The colony's name and mode, shown with the settings (M2-03). */
const GAME = { colonyName: 'Mohavár', difficulty: 'kid' };

function port(day: Partial<DayInfo> | null) {
  const sent: Command[] = [];
  const fake = {
    send: (command: Command) => sent.push(command),
    query: (query: Query) =>
      query.type === 'Game' ? { seed: 1, difficulty: 'kid', colonyName: 'Mohavár' } : day,
  } as unknown as SimulationPort;
  return { fake, sent };
}

class MemoryStore implements SettingsStore {
  saved: DeviceSettings[] = [];
  readonly #start: DeviceSettings;

  constructor(start: DeviceSettings) {
    this.#start = start;
  }

  load(): DeviceSettings {
    return this.saved.at(-1) ?? this.#start;
  }
  save(settings: DeviceSettings): void {
    this.saved.push(settings);
  }
}

describe('SettingsController', () => {
  it('sends the colony’s setting as a command', () => {
    const { fake, sent } = port({ follow: true });
    new SettingsController(fake, null).setFollowDay(false);
    expect(sent).toEqual([{ type: 'SetFollowDay', follow: false }]);
  });

  it('saves the quality on the device; the view keeps the one it was built with', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'high', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    const presenter = new SettingsPresenter(fake, controller);
    expect(presenter.getSnapshot()).toEqual({
      followDay: true,
      quality: 'high',
      applied: 'high',
      eased: false,
      notes: true,
      crewUnit: 'count',
      ...GAME,
      ...SHOWN,
    });
    controller.setQuality('high');
    expect(store.saved).toEqual([]);
    controller.setQuality('low');
    expect(store.saved).toEqual([{ quality: 'low', notes: true, crewUnit: 'count', ...SOUND }]);
    presenter.refresh();
    expect(presenter.getSnapshot()).toEqual({
      followDay: true,
      quality: 'low',
      applied: 'high',
      eased: false,
      notes: true,
      crewUnit: 'count',
      ...GAME,
      ...SHOWN,
    });
  });

  it('has nothing to follow without a garden, and works without a store', () => {
    const { fake } = port(null);
    const controller = new SettingsController(fake, null);
    controller.setQuality('low');
    expect(new SettingsPresenter(fake, controller).getSnapshot()).toEqual({
      followDay: null,
      quality: 'low',
      applied: 'medium',
      eased: false,
      notes: true,
      crewUnit: 'count',
      ...GAME,
      ...SHOWN,
    });
  });

  it('switches the decision notes off and on, on the device (M2-06b)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    controller.setNotes(true);
    expect(store.saved).toEqual([]);
    controller.setNotes(false);
    expect(controller.notesOn).toBe(false);
    expect(store.saved).toEqual([{ quality: 'medium', notes: false, crewUnit: 'count', ...SOUND }]);
    expect(new SettingsPresenter(fake, controller).getSnapshot().notes).toBe(false);
  });

  it('keeps how the work split is written on the device (MS-01b)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    controller.setCrewUnit('count');
    expect(store.saved).toEqual([]);
    controller.setCrewUnit('percent');
    expect(store.saved).toEqual([
      { quality: 'medium', notes: true, crewUnit: 'percent', ...SOUND },
    ]);
    expect(new SettingsPresenter(fake, controller).getSnapshot().crewUnit).toBe('percent');
  });

  it('keeps the sound volumes and the mute on the device, within 0 … 1 (M5-01)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    controller.setVolume('music', 0.6);
    expect(store.saved).toEqual([]);
    controller.setVolume('music', 1.4);
    controller.setVolume('effects', 0.2);
    controller.setMuted(true);
    expect(controller.volumes).toEqual({ music: 1, effects: 0.2, muted: true });
    expect(store.saved.at(-1)).toMatchObject({ music: 1, effects: 0.2, muted: true });
    expect(new SettingsPresenter(fake, controller).getSnapshot()).toMatchObject({
      music: 1,
      effects: 0.2,
      muted: true,
    });
  });

  it('keeps the wish for fewer moving things on the device (M5-02)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    controller.setCalmMotion(false);
    expect(store.saved).toEqual([]);
    controller.setCalmMotion(true);
    expect(controller.calmMotion).toBe(true);
    expect(store.saved.at(-1)).toMatchObject({ calmMotion: true });
    expect(new SettingsPresenter(fake, controller).getSnapshot().calmMotion).toBe(true);
  });

  it('remembers on the device that the news of the forest was read (M7-02c3)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    expect(controller.forestNewsRead).toBe(false);
    controller.readForestNews();
    controller.readForestNews();
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0]).toMatchObject({ forestNewsRead: true });
  });

  it('remembers on the device whether the minimap is open (M7-02d)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    const controller = new SettingsController(fake, store);
    expect(controller.minimapOpen).toBe(true);
    controller.setMinimapOpen(false);
    controller.setMinimapOpen(false);
    expect(store.saved).toHaveLength(1);
    expect(controller.minimapOpen).toBe(false);
  });
});
