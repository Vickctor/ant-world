import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './FlightArt.module.css';

const STAR = 'M12 2.6l2.8 6.1 6.6.7-4.9 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-4.9-4.5 6.6-.7z';
const PLACES = [1, 2, 3] as const;
/** Where the winged ants of the drawing are, how big and how turned. */
const FLYERS = [
  [52, 78, 0.7, -38],
  [98, 52, 0.85, -30],
  [152, 64, 0.6, -46],
  [196, 30, 1.25, -28],
  [262, 48, 0.75, -34],
  [300, 22, 0.55, -20],
] as const;

/** One to three stars, inked where they were earned. */
export function Stars({ count }: { readonly count: number }) {
  const label = t('flight.over.stars', { stars: formatInteger(count) });
  return (
    <p className={styles.stars} role="img" aria-label={label} data-stars={count}>
      {PLACES.map((place) => (
        <svg key={place} viewBox="0 0 24 24" aria-hidden="true" data-on={place <= count}>
          <path d={STAR} />
        </svg>
      ))}
    </p>
  );
}

/** A pen drawing of the winged ants rising from the mound into the summer sky. */
export function FlightArt() {
  return (
    <svg className={styles.art} viewBox="0 0 340 120" aria-hidden="true">
      <circle cx="286" cy="34" r="20" className={styles.sun} />
      <path d="M0 112 C60 108 84 92 118 92 C150 92 176 108 340 112 V120 H0 Z" />
      <ellipse cx="118" cy="93" rx="7" ry="2.4" className={styles.door} />
      {FLYERS.map(([x, y, size, turn]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
          <ellipse
            cx="-3"
            cy="-7"
            rx="14"
            ry="3.6"
            transform="rotate(28)"
            className={styles.wing}
          />
          <ellipse
            cx="-3"
            cy="-6"
            rx="10"
            ry="2.8"
            transform="rotate(54)"
            className={styles.wing}
          />
          <ellipse cx="-9" cy="0" rx="7" ry="3.6" />
          <ellipse cx="1" cy="0" rx="4.4" ry="3" />
          <circle cx="7.5" cy="0" r="2.5" />
          <path d="M9 -1 l4 -3 l3 1 M9 1 l5 0 l3 2" className={styles.line} />
        </g>
      ))}
    </svg>
  );
}
