import '@ui/styles/tokens.css';
import '@ui/styles/paper.css';
import { createRoot } from 'react-dom/client';
import { PlainHost } from './PlainHost';
import styles from './SpikePage.module.css';
import { SpikePanel } from './SpikePanel';
import { type SpikeBench, SpikeSession } from './SpikeSession';
import type { SpikeStatsViewModel } from './SpikeStatsPresenter';
import type { GardenSpikeOptions } from './spikeOptions';

/** Read by the measurement script (tests/perf). */
export interface SpikeProbe {
  readonly ready: () => boolean;
  readonly stats: () => SpikeStatsViewModel;
  readonly reset: () => void;
  /** Garden ↔ nest slice, like the panel's button. */
  readonly toggleView: () => void;
  /** Digs (or fills) the cut face at a voxel column, like a click in the slice view. */
  readonly digAt: (x: number, y: number, fill?: boolean) => void;
  /** Times distance fields and reports the NPC tick and meshing figures (ADR-0015). */
  readonly bench: () => SpikeBench;
}

declare global {
  interface Window {
    __hvSpike?: SpikeProbe;
  }
}

/**
 * Entry of `/?spike=garden` (M0-07, M0-08): the measurement scene and its panel, in a chunk
 * of its own so three.js stays out of the game's start-up bundle. No StrictMode here: the
 * renderer is created imperatively, once per canvas.
 */
export function startSpike(container: HTMLElement, options: GardenSpikeOptions): void {
  const session = new SpikeSession(options);
  window.__hvSpike = {
    ready: () => session.ready,
    stats: () => {
      session.stats.refresh();
      return session.stats.getSnapshot();
    },
    reset: () => session.resetStats(),
    toggleView: () => session.toggleView(),
    digAt: (x, y, fill = false) => session.digAt(x, y, fill),
    bench: () => session.bench(),
  };

  createRoot(container).render(
    <main className={styles.page} data-testid="spike-root">
      <PlainHost session={session} />
      <SpikePanel view={session.stats} options={options} onToggleView={session.toggleView} />
    </main>,
  );
}
