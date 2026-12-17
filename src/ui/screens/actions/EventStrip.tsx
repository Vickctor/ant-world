import { type ReactNode, useState } from 'react';
import styles from './EventStrip.module.css';

export interface EventStripProps {
  /** The one line that is always in sight. */
  readonly summary: ReactNode;
  /** What opens under the line on a click; without it, the line itself unfolds. */
  readonly children?: ReactNode;
  /** An alert stands out (a spider, water in the nest). */
  readonly tone?: 'alert' | 'status';
  /** The colour down the left edge, as the thing's flag in the garden. */
  readonly colour?: 'squad1' | 'squad2' | 'squad3' | 'post' | 'trail';
  readonly testId?: string;
  /** Further data attributes for the tests, on the strip itself. */
  readonly data?: Readonly<Record<`data-${string}`, string | number | boolean>>;
}

/**
 * A small event in the top right corner (the owner's choice of 2026-12-17): one line, which a
 * click opens to the whole card with its buttons, and closes again.
 */
export function EventStrip(props: EventStripProps) {
  const [open, setOpen] = useState(false);
  const { summary, children, tone = 'status', colour, testId, data } = props;
  return (
    <div
      className={styles.strip}
      role={tone}
      data-tone={tone}
      data-colour={colour}
      data-open={open || undefined}
      data-testid={testId}
      {...data}
    >
      <button
        type="button"
        className={styles.line}
        aria-expanded={open}
        data-testid={testId && `${testId}-strip`}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.summary}>{summary}</span>
        <span className={styles.chevron} aria-hidden="true" />
      </button>
      {open && children && <div className={styles.detail}>{children}</div>}
    </div>
  );
}
