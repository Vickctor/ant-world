import type { ReactNode } from 'react';
import { useKey } from '../hooks/useKey';
import { t } from '../i18n/t';
import styles from './InfoCard.module.css';

export interface InfoCardProps {
  /** What the card is of, for screen readers. */
  readonly label: string;
  readonly testId: string;
  readonly data?: Readonly<Record<`data-${string}`, string | number | boolean>>;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * The card of what the player clicked in the garden or the nest: a title, the lines given, and
 * a close mark. Esc closes it too.
 */
export function InfoCard({ label, testId, data, title, onClose, children }: InfoCardProps) {
  useKey('Escape', onClose);
  return (
    <section className={styles.card} aria-label={label} data-testid={testId} {...data}>
      <button
        type="button"
        className={styles.close}
        aria-label={t('nature.close')}
        title={t('nature.close')}
        onClick={onClose}
      >
        ×
      </button>
      <h2 className={styles.name} ref={toTop}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** What scrolls round the card may still be where the one before it was read. */
const toTop = (title: HTMLElement | null) => title?.scrollIntoView?.({ block: 'nearest' });

export interface FactProps {
  readonly name: string;
  readonly value: ReactNode;
  /** Draws a bar under the line, this full (0 … 1). */
  readonly share?: number;
  readonly hint?: string;
  /** On the whole line. */
  readonly testId?: string;
  readonly data?: Readonly<Record<`data-${string}`, string | number>>;
}

/** A line of the card's facts (inside a `dl`): a soft name and a strong value. */
export function Fact({ name, value, share, hint, testId, data }: FactProps) {
  return (
    <div className={styles.fact} data-testid={testId} {...data}>
      <dt>{name}</dt>
      <dd title={hint}>{value}</dd>
      {share !== undefined && (
        <span className={styles.bar} aria-hidden="true">
          <span style={{ width: `${Math.min(100, Math.round(share * 100))}%` }} />
        </span>
      )}
    </div>
  );
}
