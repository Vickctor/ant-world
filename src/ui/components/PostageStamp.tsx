import type { StampId } from '@domain/progress/Stamp';
import { t } from '../i18n/t';
import styles from './PostageStamp.module.css';
import { ART_H, ART_W } from './stampArt/artParts';
import { STAMP_ART } from './stampArt/stampArt';

export interface PostageStampProps {
  readonly id: StampId;
  /** The size stamps' face value; null for the others. */
  readonly value: number | null;
  /** False draws the empty place with the stamp's goal. */
  readonly earned: boolean;
  /** Earned since the player last looked. */
  readonly fresh?: boolean;
  readonly size?: 'small' | 'large';
  readonly selected?: boolean;
  /** Stamps it down, as the card of new stamps shows it. */
  readonly stamping?: boolean;
  readonly onSelect?: () => void;
}

/**
 * A stamp of the field journal (M2-07, ADR-0041): a postage stamp with a perforated edge, its
 * own drawing and its name; one not yet earned is a dashed empty place with what earns it.
 */
export function PostageStamp(props: PostageStampProps) {
  const { id, value, earned, fresh = false, size = 'small', selected = false } = props;
  const name = t(`stamps.name.${id}`);
  const className = [
    earned ? styles.stamp : styles.empty,
    size === 'large' ? styles.large : '',
    selected ? styles.selected : '',
    props.stamping ? styles.stamping : '',
  ].join(' ');
  const body = earned ? (
    <StampFace id={id} value={value} name={name} fresh={fresh} />
  ) : (
    <span className={styles.goal}>{t(`stamps.goal.${id}`)}</span>
  );
  if (!props.onSelect) {
    return (
      <span className={className} data-stamp={id} data-earned={earned}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={className}
      onClick={props.onSelect}
      aria-pressed={selected}
      aria-label={earned ? name : t('stamps.missing', { name })}
      data-stamp={id}
      data-earned={earned}
      data-testid="journal-stamp"
    >
      {body}
    </button>
  );
}

function StampFace(props: { id: StampId; value: number | null; name: string; fresh: boolean }) {
  const Art = STAMP_ART[props.id];
  return (
    <>
      <span className={styles.picture}>
        <svg viewBox={`0 0 ${ART_W} ${ART_H}`} className={styles.art} aria-hidden="true">
          <Art />
        </svg>
        {props.value !== null && <span className={styles.value}>{props.value}</span>}
        {props.fresh && <span className={styles.fresh}>{t('stamps.fresh')}</span>}
      </span>
      <span className={styles.caption}>{props.name}</span>
    </>
  );
}
