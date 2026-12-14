import type { ReactNode } from 'react';
import styles from './DebugPanel.module.css';

/** A titled group of the debug panel. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      {children}
    </section>
  );
}

/** A row of buttons under a label. */
export function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div className={styles.row}>{children}</div>
    </fieldset>
  );
}

/** A label and its value; `raw` is the number behind it, for the tests. */
export function Value(props: {
  label: string;
  testId?: string;
  raw?: number;
  children: ReactNode;
}) {
  return (
    <div className={styles.value}>
      <span className={styles.label}>{props.label}</span>
      <span data-testid={props.testId} data-value={props.raw}>
        {props.children}
      </span>
    </div>
  );
}
