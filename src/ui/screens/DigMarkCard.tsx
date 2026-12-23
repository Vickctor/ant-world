import type { DigMarkCardModel } from '@application/presenters/ChamberPresenter';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ChamberCard.module.css';

export interface DigMarkCardProps {
  readonly mark: DigMarkCardModel;
  readonly onRemove: () => void;
  readonly onClose: () => void;
}

/**
 * The card of a marked chamber not dug out yet, opened by a click on its outline in the slice:
 * what it will be, how far its digging is, its turn, and the red × that takes the mark away
 * (not from the sun chamber, which belongs to its upgrade).
 */
export function DigMarkCard({ mark, onRemove, onClose }: DigMarkCardProps) {
  const { purpose, upgrade, order, marks, percentDug, idle } = mark;
  const percent = t('chamber.percent', { percent: formatInteger(percentDug) });
  return (
    <section
      className={styles.card}
      aria-label={t('chamber.label')}
      data-testid="dig-mark-card"
      data-mark={mark.id}
      data-order={order}
    >
      <button
        type="button"
        className={styles.close}
        aria-label={t('chamber.close')}
        title={t('chamber.close')}
        onClick={onClose}
      >
        ×
      </button>
      <h2 className={styles.name}>
        {t(`directives.digMarks.place.${upgrade ?? purpose ?? 'plain'}`)}
      </h2>
      <p className={styles.about}>
        {t(order === 1 ? 'chamber.mark.now' : 'chamber.mark.waiting')}
        {purpose && ` ${t(`directives.digMarks.about.${purpose}`)}`}
      </p>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>{t('chamber.mark.dug')}</dt>
          <dd data-testid="dig-mark-percent">{percent}</dd>
          <span className={styles.bar} aria-hidden="true">
            <span style={{ width: percent }} />
          </span>
        </div>
        <div className={styles.fact}>
          <dt>{t('chamber.mark.turn')}</dt>
          <dd>{t('chamber.used', { used: formatInteger(order), room: formatInteger(marks) })}</dd>
        </div>
      </dl>
      {idle && <p className={styles.state}>{t('directives.digMarks.noShare')}</p>}
      {upgrade === null && (
        <button
          type="button"
          className={styles.remove}
          title={t('chamber.mark.removeHint')}
          data-testid="dig-mark-remove"
          onClick={onRemove}
        >
          <span className={styles.cross} aria-hidden="true">
            ×
          </span>{' '}
          {t('directives.clearHint')}
        </button>
      )}
    </section>
  );
}
