import { type ReactNode, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n/t';
import { pickedIn } from './SelectionPanel';
import styles from './SharedWell.module.css';
import { sideAfter, type WellSide } from './wellSide';

const SIDES: readonly WellSide[] = ['work', 'selection'];

/**
 * On a touch screen the work split and the selection panel share one place (M8-16), so that both
 * have buttons a finger can hit: what is newly picked, or a tool's prompt, comes to the front by
 * itself, and the two tabs turn it over.
 */
export function SharedWell({ work, selection }: { work: ReactNode; selection: ReactNode }) {
  const [side, setSide] = useState<WellSide>('work');
  const sides = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = sides.current;
    if (!element) return;
    let was = '';
    const look = () => {
      const now = pickedIn(element);
      const before = was;
      was = now;
      setSide((last) => sideAfter(last, before, now));
    };
    // The cards draw by themselves, each from its own presenter: the panel tells what it has.
    const observer = new MutationObserver(look);
    observer.observe(element, { childList: true, subtree: true });
    look();
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={sides} className={styles.well} data-side={side} data-testid="shared-well">
      <div className={styles.tabs} role="tablist" aria-label={t('touch.tabs')}>
        {SIDES.map((one) => (
          <button
            key={one}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={side === one}
            data-testid={`well-${one}`}
            onClick={() => setSide(one)}
          >
            <span>{t(`touch.${one}`)}</span>
          </button>
        ))}
      </div>
      {work}
      {selection}
    </div>
  );
}
