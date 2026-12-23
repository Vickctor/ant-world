import type {
  QueenPage,
  QueenViewModel,
  SoldiersCard,
} from '@application/presenters/QueenPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import { ChronicleIcon } from '../../components/ChronicleIcon';
import { useViewModel } from '../../hooks/useViewModel';
import { formatDate, formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { chronicleSentence } from './chronicleSentences';
import { DirectionChoice } from './DirectionChoice';
import styles from './QueenTab.module.css';

const DAYS_PER_YEAR = 365;
const PACES: readonly LayingPace[] = ['restrained', 'usual', 'plentiful'];
const DIRECTIONS: readonly RearingDirection[] = ['workers', 'few', 'many'];

export interface QueenTabProps {
  readonly queen: ViewModelSource<QueenViewModel>;
  /** The player asks for a pace of laying (M8-01a). */
  readonly onPace: (pace: LayingPace) => void;
  /** The player asks for soldiers, or for workers only (M8-01b). */
  readonly onSoldiers: (direction: RearingDirection) => void;
}

/**
 * The queen's page (M2-07d, ADR-0044): her name and age, the colony's day, how she is and
 * how much she lays in words and numbers, and her life story from the chronicle.
 */
export function QueenTab({ queen, onPace, onSoldiers }: QueenTabProps) {
  const { page } = useViewModel(queen);
  if (!page) {
    return (
      <div className={styles.tab} data-testid="journal-queen">
        <p className={styles.hint}>{t('queen.none')}</p>
      </div>
    );
  }
  return (
    <div className={styles.tab} data-testid="journal-queen">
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
      {page.gone ? <Gone page={page} /> : <Living page={page} />}
      {!page.gone && <PaceChoice page={page} onPace={onPace} />}
      {!page.gone && <SoldierChoice soldiers={page.soldiers} onSoldiers={onSoldiers} />}
      <h3 className={styles.heading}>{t('queen.story')}</h3>
      {page.story.length === 0 && <p className={styles.hint}>{t('queen.storyEmpty')}</p>}
      <ul className={styles.story} data-testid="queen-story">
        {page.story.map((line) => (
          <li key={line.key} className={styles.line}>
            <ChronicleIcon kind={line.kind} />
            <span>
              <span className={styles.date}>{formatDate(line.worldMs)}</span>{' '}
              {chronicleSentence(line)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Living({ page }: { readonly page: QueenPage }) {
  const percent = formatInteger(page.agePercent);
  return (
    <dl className={styles.facts}>
      <dt>{t('queen.condition.label')}</dt>
      <dd data-testid="queen-condition" data-condition={page.condition}>
        {t(`queen.condition.${page.condition}`)}
      </dd>
      <dt>{t('queen.laying.label')}</dt>
      <dd data-testid="queen-laying" data-ageing={page.ageing}>
        {page.eggsPerDay > 0
          ? t('queen.laying.perDay', { eggs: formatDecimal(page.eggsPerDay) })
          : t('queen.laying.none')}{' '}
        {t(`queen.laying.ageing.${page.ageing}`, { percent })}
        <span className={styles.hint}> {t('queen.laying.hint')}</span>
      </dd>
    </dl>
  );
}

/** How much she should lay (M8-01a, ADR-0110): three paces, and what the chosen one means. */
function PaceChoice({ page, onPace }: { page: QueenPage; onPace: (pace: LayingPace) => void }) {
  return (
    <DirectionChoice
      name="laying-pace"
      testId="queen-pace"
      label={t('queen.pace.label')}
      options={PACES.map((value) => ({ value, label: t(`queen.pace.${value}.label`) }))}
      chosen={page.pace}
      onChoose={onPace}
    >
      {t(`queen.pace.${page.pace}.hint`)}
      {page.extraProteinUg > 0 &&
        ` ${t('queen.pace.extra', { protein: formatInteger(page.extraProteinUg) })}`}
      {page.underfed && ` ${t('queen.pace.underfed')}`}
    </DirectionChoice>
  );
}

/** What the larvae should grow into (M8-01b, ADR-0110), and what comes of it. */
function SoldierChoice(props: {
  soldiers: SoldiersCard;
  onSoldiers: (direction: RearingDirection) => void;
}) {
  const { direction, open, grown, raising, firstDays, short } = props.soldiers;
  const options = DIRECTIONS.map((value) => ({
    value,
    label: t(`queen.soldiers.${value}.label`),
    off: !open && value !== 'workers',
  }));
  return (
    <DirectionChoice
      name="soldier-rearing"
      testId="queen-soldiers"
      label={t('queen.soldiers.label')}
      options={options}
      chosen={direction}
      onChoose={props.onSoldiers}
    >
      {t(open ? `queen.soldiers.${direction}.hint` : 'queen.soldiers.locked')}
      {grown > 0 && ` ${t('queen.soldiers.grown', { count: formatInteger(grown) })}`}
      {raising > 0 && ` ${t('queen.soldiers.raising', { count: formatInteger(raising) })}`}
      {firstDays !== null && ` ${t('queen.soldiers.first', { days: formatInteger(firstDays) })}`}
      {open && direction !== 'workers' && raising === 0 && ` ${t('queen.soldiers.none')}`}
      {short !== null && ` ${t(`queen.soldiers.short.${short}`)}`}
    </DirectionChoice>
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
