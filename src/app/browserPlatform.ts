import type { SaveArchive } from '@application/ports/SaveArchive';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { SettingsStore } from '@application/ports/SettingsStore';
import { WebAudioService } from '@infrastructure/audio/WebAudioService';
import { BrowserStoragePersistence } from '@infrastructure/persistence/BrowserStoragePersistence';
import {
  type KeyValueStorage,
  LocalSettingsStore,
} from '@infrastructure/settings/LocalSettingsStore';
import { BrowserCalendar } from '@infrastructure/time/BrowserCalendar';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import type { Platform } from './gameOptions';

/**
 * The browser's clocks and frames; `saves` is the repository the boot loaded from, which also
 * keeps the copies (M2-04).
 */
export function browserPlatform(
  saves: (SaveRepository & SaveArchive) | null = null,
  settings: SettingsStore = browserSettings(),
): Platform {
  return {
    wallClock: new BrowserWallClock(),
    frames: new RafFrameScheduler(),
    saves,
    archive: saves,
    persistence: new BrowserStoragePersistence(),
    reload: () => window.location.reload(),
    calendar: new BrowserCalendar(),
    settings,
    audio: browserAudio(),
  };
}

/** This device's settings, in the browser's local storage. */
export function browserSettings(): SettingsStore {
  return new LocalSettingsStore(browserStorage());
}

/**
 * The game's sound, unlocked by the player's first click or key (the browser's rule); none
 * where the browser has no Web Audio.
 */
function browserAudio(): WebAudioService | null {
  if (typeof AudioContext === 'undefined') return null;
  const audio = new WebAudioService(() => {
    try {
      return new AudioContext();
    } catch {
      return null;
    }
  });
  const unlock = (): void => {
    audio.unlock();
    if (!audio.ready) return;
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  // While the 3D view loads, once the first screen is up.
  setTimeout(() => audio.prepare(), 0);
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  return audio;
}

/** The browser's local storage, or none where it is refused (some private modes). */
function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
