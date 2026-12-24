import type {
  AntCardModel,
  AntLifeStory as LifeStory,
} from '@application/presenters/AntCardPresenter';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './AntLifeStory.module.css';

/** The counted work, in the order the card lists it. */
const COUNTS = ['loads', 'milkings', 'feedings', 'cleanings', 'pellets', 'led'] as const;
const FIRSTS = [
  ['firstOutDay', 'firstOut'],
  ['firstLoadDay', 'firstLoad'],
  ['firstMilkingDay', 'firstMilking'],
] as const;

/**
 * An ant's life story on its card (M2-03, ADR-0034): what it has carried, milked, fed,
 * cleaned and dug (M3-03), and when it first did what. The work never done is left out.
 */
export function AntLifeStory({ card }: { readonly card: AntCardModel }) {
  const gone = card.gone !== null;
  return (
    <section className={styles.life} data-testid="ant-card-life">
      <h3 className={styles.title}>{t(gone ? 'antCard.life.titleGone' : 'antCard.life.title')}</h3>
      {card.caste === 'queen' ? (
        <p className={styles.note}>{t('antCard.life.queen')}</p>
      ) : (
        <Deeds life={card.life} gone={gone} />
      )}
    </section>
  );
}

function Deeds({ life, gone }: { readonly life: LifeStory; readonly gone: boolean }) {
  const counts = COUNTS.filter((key) => life[key] > 0);
  const firsts = FIRSTS.filter(([day]) => life[day] !== null);
  if (counts.length === 0 && firsts.length === 0) {
    return (
      <p className={styles.note} data-testid="ant-card-life-none">
        {t(gone ? 'antCard.life.noneGone' : 'antCard.life.none')}
      </p>
    );
  }
  return (
    <>
      {counts.length > 0 && (
        <dl className={styles.counts}>
          {counts.map((key) => (
            <div key={key} className={styles.count}>
              <dt>{t(`antCard.life.${key}`)}</dt>
              <dd data-testid={`ant-card-life-${key}`} data-value={life[key]}>
                {formatInteger(life[key])}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {firsts.map(([day, text]) => (
        <p key={text} className={styles.first}>
          {t(`antCard.life.${text}`, { when: when(life[day] ?? 0) })}
        </p>
      ))}
    </>
  );
}

/** "3 naposan", or "élete első napján". */
function when(days: number): string {
  return days < 1
    ? t('antCard.life.when.firstDay')
    : t('antCard.life.when.days', { days: formatInteger(days) });
}
