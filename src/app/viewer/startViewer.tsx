import '@ui/styles/tokens.css';
import '@ui/styles/paper.css';
import { createRoot } from 'react-dom/client';
import styles from '../spike/SpikePage.module.css';
import { ViewerHost } from './ViewerHost';
import { ViewerPanel } from './ViewerPanel';
import { ViewerPresenter } from './ViewerPresenter';
import { ViewerSession } from './ViewerSession';
import type { ViewerOptions } from './viewerOptions';

/**
 * Entry of `/?viewer=<asset or group>` (M0-09): the asset viewer in a chunk of its own, so
 * three.js and the glTF loader stay out of the game's start-up bundle.
 */
export function startViewer(container: HTMLElement, options: ViewerOptions): void {
  const session = new ViewerSession(options);
  const presenter = new ViewerPresenter(session);
  createRoot(container).render(
    <main className={styles.page} data-testid="viewer-root">
      <ViewerHost session={session} />
      <ViewerPanel
        view={presenter}
        onLod={session.setLod}
        onPlaceholders={session.setShowPlaceholders}
        onCamera={session.setCamera}
        onClip={session.setClip}
        onFocus={session.focus}
      />
    </main>,
  );
}
