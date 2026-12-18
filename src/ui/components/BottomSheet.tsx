import type { ReactNode } from 'react';
import { useLingering } from '../hooks/useLingering';
import styles from './BottomSheet.module.css';

/** How long the sheet slides; matches `--sheet-slide` in the stylesheet. */
const SLIDE_MS = 260;

export interface BottomSheetProps {
  /** The headline on the sheet's tab, always in sight. */
  readonly title: string;
  readonly open: boolean;
  readonly onToggle: () => void;
  /** The tab's tooltip. */
  readonly hint?: string;
  /** A dot on the tab while something new waits inside, with its spoken label. */
  readonly news?: string | null;
  /** The tab stands out (a decision note's shift is at work). */
  readonly marked?: boolean;
  /** `tree`: the upgrade tree's five columns and its details beside them (M5-04). */
  readonly width: 'narrow' | 'wide' | 'tree';
  readonly label: string;
  readonly tabTestId: string;
  readonly children: ReactNode;
}

/**
 * A page that rises from the bottom edge (ADR-0047): closed, only its tab with the headline
 * shows; a click on the tab slides it up, another back down. What is inside is drawn only
 * while it is open or sliding, so a closed page reads nothing and marks nothing as seen.
 */
export function BottomSheet(props: BottomSheetProps) {
  const { open, news } = props;
  const drawn = useLingering(open, SLIDE_MS);
  return (
    <section
      className={styles.sheet}
      data-width={props.width}
      data-open={open || undefined}
      data-shown={drawn || undefined}
      aria-label={props.label}
    >
      <button
        type="button"
        className={styles.tab}
        title={props.hint}
        aria-expanded={open}
        data-marked={props.marked || undefined}
        data-testid={props.tabTestId}
        onClick={props.onToggle}
      >
        <span className={styles.title}>{props.title}</span>
        {news && <span className={styles.dot} role="img" aria-label={news} />}
        <span className={styles.chevron} aria-hidden="true" />
      </button>
      <div className={styles.body} inert={!open}>
        <div className={styles.fold}>{drawn && props.children}</div>
      </div>
    </section>
  );
}
