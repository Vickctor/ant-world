import type { DigMarkCardModel } from '@application/presenters/ChamberPresenter';
import { Fact, InfoCard } from '../components/InfoCard';
import styles from '../components/InfoCard.module.css';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { digMarkPlace } from './DigSection';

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
  const about = mark.entrance ? 'entrance' : purpose;
  const percent = t('chamber.percent', { percent: formatInteger(percentDug) });
  return (
    <InfoCard
      label={t('chamber.label')}
      testId="dig-mark-card"
      data={{ 'data-mark': mark.id, 'data-order': order }}
      title={t(`directives.digMarks.place.${digMarkPlace(mark)}`)}
      onClose={onClose}
    >
      <p className={styles.about}>
        {t(order === 1 ? 'chamber.mark.now' : 'chamber.mark.waiting')}
        {about && ` ${t(`directives.digMarks.about.${about}`)}`}
      </p>
      <dl className={styles.facts}>
        <Fact
          name={t('chamber.mark.dug')}
          value={<span data-testid="dig-mark-percent">{percent}</span>}
          share={percentDug / 100}
        />
        <Fact
          name={t('chamber.mark.turn')}
          value={t('chamber.used', { used: formatInteger(order), room: formatInteger(marks) })}
        />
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
    </InfoCard>
  );
}
