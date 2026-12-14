import type { SaveRepository } from '@application/ports/SaveRepository';
import {
  type KeyValueStorage,
  LocalSettingsStore,
} from '@infrastructure/settings/LocalSettingsStore';
import { BrowserCalendar } from '@infrastructure/time/BrowserCalendar';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import type { Platform } from './gameOptions';

/** The browser's clocks and frames; `saves` is the repository the boot loaded from. */
export function browserPlatform(saves: SaveRepository | null = null): Platform {
  return {
    wallClock: new BrowserWallClock(),
    frames: new RafFrameScheduler(),
    saves,
    calendar: new BrowserCalendar(),
    settings: new LocalSettingsStore(browserStorage()),
  };
}

/** The browser's local storage, or none where it is refused (some private modes). */
function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
