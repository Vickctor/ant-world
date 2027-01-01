import type { GaugeNote, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import { formatDate, formatHour } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './GaugeBubble.module.css';

export interface GaugeBubbleProps {
  readonly note: GaugeNote;
  /** What the meter's own hint says: its level, and how long the store lasts. */
  readonly hint: string;
  /** Which of the texts tells what the lack brings. */
  readonly risks: GaugesViewModel['risks'];
  readonly onClose: () => void;
}

/**
 * A gauge explained (M2-07e, ADR-0045), under the colony card's meters: what the journal sees
 * and since when, what moves it, what it may lead to, what may cause it, and what the player
 * can do. A fine gauge tells what moves it and how the player can act on it too (MS-01d).
 */
export function GaugeBubble({ note, hint, risks, onClose }: GaugeBubbleProps) {
  const need = t(`hud.need.${note.kind}`);
  const since = note.longAgo ? formatDate(note.since) : formatHour(note.since);
  const fine = note.level === 'fine';
  return (
    <section
      className={styles.bubble}
      aria-label={t('gauges.open', { need })}
      data-testid="gauge-bubble"
      data-kind={note.kind}
      data-level={note.level}
    >
      <header className={styles.head}>
        <strong>{need}</strong>
        <span className={styles.level}>{t(`gauges.level.${note.level}`)}</span>
        <span className={styles.since}>{t('gauges.since', { time: since })}</span>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label={t('gauges.close')}
        >
          ×
        </button>
      </header>
      <h3 className={styles.heading}>{t('gauges.sees')}</h3>
      <p className={styles.text}>{hint}</p>
      {fine && <p className={styles.text}>{t('gauges.fine')}</p>}
      <h3 className={styles.heading}>{t('gauges.moves')}</h3>
      <p className={styles.text}>{t(`gauges.movedBy.${note.kind}`)}</p>
      {!fine && (
        <>
          <h3 className={styles.heading}>{t('gauges.risk')}</h3>
          <p className={styles.text}>{t(`gauges.${risks}.${note.kind}`)}</p>
          <h3 className={styles.heading}>{t('gauges.cause')}</h3>
          <ul className={styles.list} data-testid="gauge-causes">
            {note.causes.length === 0 && <li>{t('gauges.causes.none')}</li>}
            {note.causes.map(({ cause, certain }) => (
              <li key={cause}>
                {t(`gauges.causes.${cause}`)}
                {!certain && <em className={styles.possible}> ({t('gauges.possible')})</em>}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className={styles.heading}>{t('gauges.advice')}</h3>
      <ul className={styles.list} data-testid="gauge-advice">
        {note.advice.map((tip) => (
          <li key={tip}>{t(`gauges.tips.${tip}`)}</li>
        ))}
      </ul>
    </section>
  );
}
