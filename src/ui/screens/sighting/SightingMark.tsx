import type { SightingController } from '@application/controllers/SightingController';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t } from '../../i18n/t';
import { edgePoint } from './edgePoint';
import styles from './SightingMark.module.css';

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
          <RobinPicture />
          <span className={styles.name}>{t(`sighting.name.${kind}`)}</span>
        </button>
      )}
    </div>
  );
}

function RobinPicture() {
  return (
    <svg viewBox="0 0 40 40" className={styles.picture} aria-hidden="true" focusable="false">
      <path d="M27 22 38 31l-3 2-12-5z" fill="#54452f" />
      <path d="M8 15c0-6 5-9 10-9 7 0 11 5 13 12 1 6-3 13-11 13C12 31 8 24 8 15z" fill="#7d6a46" />
      <path d="M9 21c2 7 6 10 11 10 4 0 7-2 9-5-6 0-12-2-15-7z" fill="#e9dfca" />
      <path d="M8 15c0-5 4-8 8-8 4 1 5 5 5 9 0 5-3 9-7 10-4-2-6-6-6-11z" fill="#d9652a" />
      <path d="M8 13 2 15l6 2z" fill="#2b211a" />
      <circle cx="13" cy="13" r="1.9" fill="#1a120d" />
      <circle cx="12.4" cy="12.4" r="0.6" fill="#fff" />
      <path d="M17 31v5m5-5v5" stroke="#6e4b33" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
