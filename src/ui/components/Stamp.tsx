import styles from './Stamp.module.css';

export interface StampProps {
  readonly text: string;
  /** Tooltip and accessible description. */
  readonly title?: string;
}

/** A rubber-stamp label, slightly rotated, in stamp red. */
export function Stamp({ text, title }: StampProps) {
  return (
    <span className={styles.stamp} title={title}>
      {text}
    </span>
  );
}
