import type { ReactNode } from 'react';
import styles from './PanelCard.module.css';

export interface PanelCardProps {
  readonly title: string;
  /** The colour mark before the title: a squad's, a post's or a trail's, as in the garden. */
  readonly colour?: 'squad1' | 'squad2' | 'squad3' | 'post' | 'trail';
  readonly testId: string;
  readonly data?: Readonly<Record<`data-${string}`, string | number | boolean>>;
  readonly children: ReactNode;
}

/**
 * A card in the console's selection panel (ADR-0105): a heading, then the lines and buttons of
 * what it shows (a squad, a guard post, a trail).
 */
export function PanelCard({ title, colour, testId, data, children }: PanelCardProps) {
  return (
    <section className={styles.card} data-testid={testId} aria-label={title} {...data}>
      <h2 className={styles.title}>
        {colour && <span className={styles.mark} data-colour={colour} aria-hidden="true" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A row of the card: a soft name, a strong value. */
export function PanelRow(props: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className={styles.row}>
      <span className={styles.key}>{props.label}</span>
      <span className={styles.value} data-tone={props.tone}>
        {props.value}
      </span>
    </div>
  );
}

/** The card's buttons, at its foot. */
export function PanelActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}
