import type { Release, Updates, UpdateViewModel } from '@application/ports/Releases';

/** How often a game left open looks for a new version, and how soon again after a look. */
const EVERY_MS = 30 * 60_000;
const SOONEST_MS = 5 * 60_000;

/** What the watch needs of the browser; tests pass their own. */
export interface WatchBrowser {
  /** The published `version.json`; null without a network or where there is none. */
  latest(): Promise<unknown>;
  now(): number;
  /** Calls back every `ms`, and whenever the player comes back to the page. */
  wake(listener: () => void, ms: number): void;
}

const NOTHING: UpdateViewModel = { ready: false, newSaves: false };

/**
 * Looks out for a new version of the game while it is open (M11-02, ADR-0185). A start always
 * gets the newest one by itself (`public/sw.js`), but a colony may stay open for days.
 */
export class ReleaseWatch implements Updates {
  readonly #own: Release;
  readonly #browser: WatchBrowser;
  readonly #listeners = new Set<() => void>();
  #snapshot = NOTHING;
  #lookedAt = Number.NEGATIVE_INFINITY;
  #latest: Release | null = null;
  #dismissed: string | null = null;

  constructor(own: Release, browser: WatchBrowser) {
    this.#own = own;
    this.#browser = browser;
  }

  start(): void {
    void this.look();
    this.#browser.wake(() => void this.look(), EVERY_MS);
  }

  async look(): Promise<void> {
    const now = this.#browser.now();
    if (now - this.#lookedAt < SOONEST_MS) return;
    this.#lookedAt = now;
    const latest = await this.#browser.latest().catch(() => null);
    if (!isRelease(latest)) return;
    this.#latest = latest;
    this.#tell();
  }

  dismiss(): void {
    this.#dismissed = this.#latest?.build ?? null;
    this.#tell();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): UpdateViewModel => this.#snapshot;

  #tell(): void {
    const latest = this.#latest;
    const ready =
      latest !== null && latest.build !== this.#own.build && latest.build !== this.#dismissed;
    const newSaves = ready && latest.saveSchema > this.#own.saveSchema;
    if (ready === this.#snapshot.ready && newSaves === this.#snapshot.newSaves) return;
    this.#snapshot = { ready, newSaves };
    for (const listener of this.#listeners) listener();
  }
}

function isRelease(value: unknown): value is Release {
  if (typeof value !== 'object' || value === null) return false;
  const { build, saveSchema } = value as Partial<Record<keyof Release, unknown>>;
  return typeof build === 'string' && typeof saveSchema === 'number';
}

/** The browser's side of it; `base`: the game's own address, ending in a slash. */
export function watchBrowser(base: string): WatchBrowser {
  return {
    latest: async () => {
      const response = await fetch(`${base}version.json`, { cache: 'no-store' });
      return response.ok ? response.json() : null;
    },
    now: () => Date.now(),
    wake: (listener, ms) => {
      setInterval(listener, ms);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') listener();
      });
    },
  };
}
