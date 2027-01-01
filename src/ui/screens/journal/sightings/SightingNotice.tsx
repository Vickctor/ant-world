import { useViewModel } from '../../../hooks/useViewModel';
import { t } from '../../../i18n/t';
import card from '../../StampNoticeCard.module.css';
import { SightingArt } from './SightingArt';
import styles from './Sightings.module.css';
import type { SightingsSource } from './SightingsTab';
import { sightingWords } from './sightingWords';

/** A quiet note that the player has just watched something new (MV-06): its drawing and name. */
export function SightingNotice(props: {
  readonly sightings: SightingsSource;
  /** Opens the field journal at the page. */
  readonly onOpen: () => void;
}) {
  const { notice, showMs, simple } = useViewModel(props.sightings);
  if (!notice) return null;
  return (
    <div
      key={notice.key}
      className={card.card}
      style={{ animationDuration: `${showMs}ms` }}
      data-testid="sighting-notice"
      data-sighting={notice.id}
    >
      <button
        type="button"
        className={card.open}
        onClick={props.onOpen}
        title={t('sightings.open')}
      >
        <span className={styles.noticeArt}>
          <SightingArt id={notice.id} seen />
        </span>
        <span className={card.text}>
          {t('sightings.notice', { name: sightingWords(notice.id, simple).name })}
        </span>
      </button>
      <button
        type="button"
        className={card.dismiss}
        aria-label={t('sightings.dismiss')}
        title={t('sightings.dismiss')}
        onClick={() => props.sightings.dismiss()}
      >
        ×
      </button>
    </div>
  );
}
