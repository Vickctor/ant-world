import { SettingsController } from '@application/controllers/SettingsController';
import type { DeviceSettings, SettingsStore } from '@application/ports/SettingsStore';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import type { DayInfo, Query, SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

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
    const store = new MemoryStore({ quality: 'high', notes: true, crewUnit: 'count' });
    const controller = new SettingsController(fake, store);
    const presenter = new SettingsPresenter(fake, controller);
    expect(presenter.getSnapshot()).toEqual({
      followDay: true,
      quality: 'high',
      applied: 'high',
      notes: true,
      crewUnit: 'count',
      ...GAME,
    });
    controller.setQuality('high');
    expect(store.saved).toEqual([]);
    controller.setQuality('low');
    expect(store.saved).toEqual([{ quality: 'low', notes: true, crewUnit: 'count' }]);
    presenter.refresh();
    expect(presenter.getSnapshot()).toEqual({
      followDay: true,
      quality: 'low',
      applied: 'high',
      notes: true,
      crewUnit: 'count',
      ...GAME,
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
      notes: true,
      crewUnit: 'count',
      ...GAME,
    });
  });

  it('switches the decision notes off and on, on the device (M2-06b)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count' });
    const controller = new SettingsController(fake, store);
    controller.setNotes(true);
    expect(store.saved).toEqual([]);
    controller.setNotes(false);
    expect(controller.notesOn).toBe(false);
    expect(store.saved).toEqual([{ quality: 'medium', notes: false, crewUnit: 'count' }]);
    expect(new SettingsPresenter(fake, controller).getSnapshot().notes).toBe(false);
  });

  it('keeps how the work split is written on the device (MS-01b)', () => {
    const { fake } = port({ follow: true });
    const store = new MemoryStore({ quality: 'medium', notes: true, crewUnit: 'count' });
    const controller = new SettingsController(fake, store);
    controller.setCrewUnit('count');
    expect(store.saved).toEqual([]);
    controller.setCrewUnit('percent');
    expect(store.saved).toEqual([{ quality: 'medium', notes: true, crewUnit: 'percent' }]);
    expect(new SettingsPresenter(fake, controller).getSnapshot().crewUnit).toBe('percent');
  });
});
