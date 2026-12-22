import '@ui/styles/tokens.css';
import '@ui/styles/paper.css';
import { createRoot } from 'react-dom/client';
import styles from '../spike/SpikePage.module.css';
import { SampleHost } from './SampleHost';
import { SamplePanel } from './SamplePanel';
import { SampleSession } from './SampleSession';
import type { SampleOptions } from './sampleOptions';

/** Entry of `/?sample=realistic` (ADR-0112), in a chunk of its own. */
export function startSample(container: HTMLElement, options: SampleOptions): void {
  const session = new SampleSession(options);
  createRoot(container).render(
    <main className={styles.page} data-testid="sample-root">
      <SampleHost session={session} />
      <SamplePanel session={session} />
    </main>,
  );
}
