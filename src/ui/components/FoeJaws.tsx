import type { FoeRank } from '@domain/hunt/HuntBalance';
import styles from './FoeJaws.module.css';

const JAWS: Readonly<Record<FoeRank, readonly string[]>> = {
  easy: ['1'],
  medium: ['1', '2'],
  hard: ['1', '2', '3'],
  fearsome: ['1', '2', '3', '4'],
};

/** An opponent's toughness in ant jaws: one for an easy one, four for the fearsome. */
export function FoeJaws({ rank }: { readonly rank: FoeRank }) {
  return (
    <span className={styles.jaws} data-rank={rank} aria-hidden="true">
      {JAWS[rank].map((jaw) => (
        <svg
          key={jaw}
          viewBox="0 0 16 16"
          width="16"
          height="16"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M6.4 12.6C1.2 11.6-.6 4.8 5.6.8 3.6 4 3.5 5.6 4 6.8L6 6.6 4.9 8.4C5.4 9.6 6.2 10.2 7 10.4ZM9.6 12.6C14.8 11.6 16.6 4.8 10.4.8 12.4 4 12.5 5.6 12 6.8L10 6.6 11.1 8.4C10.6 9.6 9.8 10.2 9 10.4ZM4.6 13.4C5.6 11.2 10.4 11.2 11.4 13.4 10.8 15.8 5.2 15.8 4.6 13.4Z"
            fill="currentColor"
          />
        </svg>
      ))}
    </span>
  );
}
