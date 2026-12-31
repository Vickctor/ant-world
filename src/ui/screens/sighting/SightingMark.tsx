import type { SightingController } from '@application/controllers/SightingController';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t } from '../../i18n/t';
import { edgePoint } from './edgePoint';
import styles from './SightingMark.module.css';
import { SightingPicture } from './SightingPicture';

/**
 * An animal has come to the clearing and is out of sight (MV-01): a small mark at the edge of the
 * view, on its side. A click takes the camera there; nothing else ever moves it.
 */
export function SightingMark({ controller }: { readonly controller: SightingController }) {
  const kind = useSyncExternalStore(
    (listener) => controller.onChange(listener),
    () => controller.kind,
  );
  const danger = useSyncExternalStore(
    (listener) => controller.onChange(listener),
    () => controller.danger,
  );
  const frame = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLButtonElement>(null);
  useEffect(
    () =>
      controller.attachEdge((right, down, visible) => {
        const [area, button] = [frame.current, mark.current];
        if (!area || !button) return;
        button.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) return;
        const { x, y, turnDeg } = edgePoint(right, down, area.clientWidth, area.clientHeight);
        button.style.translate = `${x}px ${y}px`;
        button.style.setProperty('--turn', `${turnDeg}deg`);
      }),
    [controller],
  );
  return (
    <div ref={frame} className={styles.frame}>
      {kind && (
        <button
          ref={mark}
          type="button"
          className={styles.mark}
          aria-label={t(`sighting.${danger ? 'danger' : 'look'}.${kind}`)}
          data-danger={danger || undefined}
          data-testid="sighting-mark"
          onClick={() => controller.look()}
        >
          <span className={styles.arrow} />
          <SightingPicture kind={kind} />
          <span className={styles.name}>{t(`sighting.name.${kind}`)}</span>
        </button>
      )}
    </div>
  );
}
