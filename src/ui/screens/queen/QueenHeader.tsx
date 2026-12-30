import type { QueenPage } from '@application/presenters/QueenPresenter';
import { ChronicleIcon } from '../../components/ChronicleIcon';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './Queen.module.css';

const DAYS_PER_YEAR = 365;

/** Who the queen is, on her panel and on her page in the journal: her name, age and picture. */
export function QueenHeader({ page }: { readonly page: QueenPage }) {
  return (
    <header className={styles.header}>
      <span className={styles.portrait}>
        <ChronicleIcon kind={page.gone ? 'queenWeakened' : 'queenRecovered'} />
      </span>
      <div>
        <h2 className={styles.title} data-testid="queen-name">
          {t('queen.title', { name: page.name })}
        </h2>
        <p className={styles.meta}>
          {ageText(page.ageDays)} · {t('queen.colonyDay', { day: formatInteger(page.colonyDay) })}
        </p>
      </div>
    </header>
  );
}

/** How she is and how much she lays, or how she was lost. */
export function QueenState({ page }: { readonly page: QueenPage }) {
  if (page.gone) return <Gone page={page} />;
  const percent = formatInteger(page.agePercent);
  const { strength, trouble, wellInHours } = page.care;
  return (
    <dl className={styles.facts}>
      <dt>{t('queen.condition.label')}</dt>
      <dd data-testid="queen-condition" data-condition={page.condition} data-trouble={trouble}>
        {t(`queen.condition.${page.condition}`)}
        {strength < 100 && ` ${t('queen.strength', { percent: formatInteger(strength) })}`}
        {trouble && ` ${t(`queen.trouble.${trouble}`)}`}
        {wellInHours !== null && ` ${t('queen.heals', { hours: formatInteger(wellInHours) })}`}
      </dd>
      <dt>{t('queen.laying.label')}</dt>
      <dd data-testid="queen-laying" data-ageing={page.ageing}>
        {page.eggsPerDay > 0
          ? t('queen.laying.perDay', { eggs: formatDecimal(page.eggsPerDay) })
          : t('queen.laying.none')}{' '}
        {t(`queen.laying.ageing.${page.ageing}`, { percent })}
      </dd>
    </dl>
  );
}

function Gone({ page }: { readonly page: QueenPage }) {
  const gone = page.gone;
  if (!gone) return null;
  const ago =
    gone.daysAgo === 0
      ? t('queen.gone.today')
      : t('queen.gone.daysAgo', { days: formatInteger(gone.daysAgo) });
  const percent = page.successorPercent;
  return (
    <>
      <p className={styles.gone}>{t(`queen.gone.${gone.cause}`, { name: page.name, ago })}</p>
      {percent !== null && (
        <p data-testid="queen-successor">
          {t('queen.successor', { percent: formatInteger(percent) })}
        </p>
      )}
    </>
  );
}

/** Her age: days for a young queen, years and days for an older one. */
function ageText(days: number): string {
  if (days < DAYS_PER_YEAR) return t('queen.age.days', { days: formatInteger(days) });
  const years = Math.floor(days / DAYS_PER_YEAR);
  const rest = days - years * DAYS_PER_YEAR;
  return rest === 0
    ? t('queen.age.yearsOnly', { years: formatInteger(years) })
    : t('queen.age.years', { years: formatInteger(years), days: formatInteger(rest) });
}
