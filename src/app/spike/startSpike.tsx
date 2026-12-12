import '@ui/styles/tokens.css';
import '@ui/styles/paper.css';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { PlainHost } from './PlainHost';
import styles from './SpikePage.module.css';
import { SpikePanel } from './SpikePanel';
import { SpikeSession } from './SpikeSession';
import type { SpikeStatsViewModel } from './SpikeStatsPresenter';
import type { CrowdSpikeOptions } from './spikeOptions';

/** Loaded only for `host=r3f`, so React Three Fiber never reaches the plain host's chunk. */
const R3fHost = lazy(() => import('./R3fHost').then((module) => ({ default: module.R3fHost })));

/** Read by the measurement script (tests/perf). */
export interface SpikeProbe {
  readonly ready: () => boolean;
  readonly stats: () => SpikeStatsViewModel;
  readonly reset: () => void;
}

declare global {
  interface Window {
    __hvSpike?: SpikeProbe;
  }
}

/**
 * Entry of `/?spike=crowd` (M0-05): the render measurement scene and its panel, in a chunk
 * of its own so three.js stays out of the game's start-up bundle. No StrictMode here: the
 * renderer is created imperatively, once per canvas.
 */
export function startSpike(container: HTMLElement, options: CrowdSpikeOptions): void {
  const session = new SpikeSession(options);
  window.__hvSpike = {
    ready: () => session.ready,
    stats: () => {
      session.stats.refresh();
      return session.stats.getSnapshot();
    },
    reset: () => session.resetStats(),
  };

  createRoot(container).render(
    <main className={styles.page} data-testid="spike-root">
      {options.host === 'r3f' ? (
        <Suspense fallback={null}>
          <R3fHost session={session} />
        </Suspense>
      ) : (
        <PlainHost session={session} />
      )}
      <SpikePanel view={session.stats} options={options} />
    </main>,
  );
}
