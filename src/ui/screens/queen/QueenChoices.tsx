import type { QueenPage, SoldiersCard } from '@application/presenters/QueenPresenter';
import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { DirectionChoice } from './DirectionChoice';
import styles from './Queen.module.css';

const PACES: readonly LayingPace[] = ['restrained', 'usual', 'plentiful'];
const DIRECTIONS: readonly RearingDirection[] = ['workers', 'few', 'many'];
const FEEDING = ['even', 'queen'] as const;

/** How much she should lay (M8-01a, ADR-0110): three paces, and what the chosen one means. */
export function PaceChoice({
  page,
  onPace,
}: {
  page: QueenPage;
  onPace: (pace: LayingPace) => void;
}) {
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
export function SoldierChoice(props: {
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

/** Who eats first when food is short (M8-21). */
export function FirstChoice(props: { first: boolean; onFirst: (on: boolean) => void }) {
  const chosen = props.first ? 'queen' : 'even';
  return (
    <DirectionChoice
      name="queen-first"
      testId="queen-first"
      label={t('queen.first.label')}
      options={FEEDING.map((value) => ({ value, label: t(`queen.first.${value}.label`) }))}
      chosen={chosen}
      onChoose={(value) => props.onFirst(value === 'queen')}
    >
      {t(`queen.first.${chosen}.hint`)}
    </DirectionChoice>
  );
}

/** How many nurses keep with her (M8-21). */
export function EscortChoice(props: {
  care: QueenPage['care'];
  onEscort: (nurses: number) => void;
}) {
  const { escort, mostEscort, nurses, fewNurses } = props.care;
  return (
    <fieldset className={styles.pace} data-testid="queen-escort">
      <legend className={styles.paceLabel}>{t('queen.escort.label')}</legend>
      <div className={styles.escort}>
        <button
          type="button"
          className={styles.step}
          aria-label={t('queen.escort.fewer')}
          disabled={escort <= 0}
          data-testid="queen-escort-less"
          onClick={() => props.onEscort(escort - 1)}
        >
          −
        </button>
        <span data-testid="queen-escort-count">
          {t('queen.escort.count', { nurses: formatInteger(nurses) })}
        </span>
        <button
          type="button"
          className={styles.step}
          aria-label={t('queen.escort.more')}
          disabled={escort >= mostEscort}
          data-testid="queen-escort-more"
          onClick={() => props.onEscort(escort + 1)}
        >
          +
        </button>
      </div>
      <p className={styles.hint}>
        {t('queen.escort.hint')}
        {escort > 0 && fewNurses && ` ${t('queen.escort.few')}`}
      </p>
    </fieldset>
  );
}
