import { useTouch } from '../../hooks/useTouch';
import { useTouchHint } from '../../hooks/useTouchHint';
import { t } from '../../i18n/t';
import styles from './TouchLayer.module.css';

/** The hint's width (px, as in the style sheet), and how far it keeps from the finger. */
const HINT_WIDTH_PX = 300;
const FINGER_PX = 28;
const EDGE_PX = 10;
/** Nearer the top than this (px), the hint goes under the finger. */
const HIGH_PX = 170;

/**
 * What only a touch screen has over the game (M8-16): the hints a held finger asks for, and the
 * card that asks for a tablet held upright to be turned.
 */
export function TouchLayer() {
  const touch = useTouch();
  const hint = useTouchHint(touch);
  if (!touch) return null;
  return (
    <>
      {hint && (
        <p
          className={styles.hint}
          role="tooltip"
          data-testid="touch-hint"
          style={{
            left: Math.max(
              EDGE_PX,
              Math.min(window.innerWidth - HINT_WIDTH_PX - EDGE_PX, hint.x - HINT_WIDTH_PX / 2),
            ),
            ...(hint.y < HIGH_PX
              ? { top: hint.y + FINGER_PX }
              : { bottom: window.innerHeight - hint.y + FINGER_PX }),
          }}
        >
          {hint.text}
        </p>
      )}
      <div className={styles.rotate} data-testid="rotate-notice">
        <div className={styles.card}>
          <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
            <rect x="21" y="8" width="22" height="34" rx="4" opacity="0.4" />
            <rect x="8" y="34" width="38" height="24" rx="4" />
            <path d="M49 14a17 17 0 0 1 7 17M56 31l-5-4M56 31l4-5" />
          </svg>
          <h2>{t('touch.rotateTitle')}</h2>
          <p>{t('touch.rotateText')}</p>
        </div>
      </div>
    </>
  );
}
