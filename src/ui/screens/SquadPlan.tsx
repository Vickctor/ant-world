import type { SquadController } from '@application/controllers/SquadController';
import type { SquadsViewModel, SquadTarget } from '@application/presenters/SquadPresenter';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { PromptCard } from './console/PromptCard';
import styles from './SquadPanel.module.css';

export const oddsText = (odds: HuntOdds) =>
  t('squads.odds.label', { odds: t(`squads.odds.${odds}`) });

/** What the squad will do at its target. */
function aboutKey(planned: SquadTarget, hunting: boolean) {
  if (planned === 'place') return 'squads.aboutPlace';
  if (planned === 'larva') return 'squads.aboutLarva';
  if (planned === 'spider') return 'squads.aboutSpider';
  return hunting ? 'squads.aboutHunt' : 'squads.aboutFood';
}

/** The new squad's plan (MS-05b): what for, how many of the free ants, and the send button. */
export function SquadPlan(props: {
  model: SquadsViewModel;
  controller: SquadController;
  onCancel: () => void;
}) {
  const { model, controller, onCancel } = props;
  const { planned, odds, free, count, full } = model;
  if (planned === null) return null;
  const ready = !full && free > 0;
  const refused = full ? t('squads.full') : free === 0 ? t('squads.none') : null;
  return (
    <PromptCard
      icon="squad"
      title={t('squads.target', { target: t(`squads.food.${planned}`) })}
      text={t(aboutKey(planned, odds !== null))}
      warning={refused === null ? null : { text: refused }}
      testId="squad-plan"
      data={{ 'data-target': planned }}
      onCancel={onCancel}
      cancelTestId="squad-cancel"
      action={
        <button
          type="button"
          className={styles.send}
          disabled={!ready}
          data-testid="squad-form"
          onClick={() => controller.form(count)}
        >
          {t('squads.form')}
        </button>
      }
    >
      {ready && <Count free={free} count={count} onCount={(n) => controller.setCount(n)} />}
      {ready && odds !== null && (
        <p className={styles.odds} data-testid="squad-odds" data-odds={odds}>
          {oddsText(odds)}
        </p>
      )}
      {ready && <Who model={model} />}
    </PromptCard>
  );
}

/** How many go: one row with the arrows, the slider between them and the number. */
function Count(props: { free: number; count: number; onCount: (count: number) => void }) {
  const { free, count, onCount } = props;
  const text = t('squads.count', { count: formatInteger(count) });
  return (
    <div className={styles.count}>
      <button
        type="button"
        className={styles.arrow}
        aria-label={t('squads.fewer')}
        disabled={count <= 1}
        data-testid="squad-fewer"
        onClick={() => onCount(count - 1)}
      >
        −
      </button>
      <input
        type="range"
        className={styles.slider}
        min={1}
        max={free}
        value={count}
        aria-label={t('squads.label')}
        aria-valuetext={text}
        data-testid="squad-slider"
        onChange={(event) => onCount(Number(event.target.value))}
      />
      <button
        type="button"
        className={styles.arrow}
        aria-label={t('squads.more')}
        disabled={count >= free}
        data-testid="squad-more"
        onClick={() => onCount(count + 1)}
      >
        +
      </button>
      <output data-testid="squad-count">{text}</output>
    </div>
  );
}

/** Who they are: the free ants, the guards, those who leave their work (M8-15), the soldiers. */
function Who({ model }: { model: SquadsViewModel }) {
  const { free, guards, lendable, lent, soldiers } = model;
  return (
    <div>
      <p className={styles.hint} data-testid="squad-who" data-lent={lent}>
        {lent > 0 && `${t('squads.lent', { lent: formatInteger(lent) })} `}
        {t('squads.free', { free: formatInteger(free - guards - lendable) })}
        {guards > 0 && ` ${t('squads.guards', { guards: formatInteger(guards) })}`}
        {lendable > 0 && lent === 0 && (guards > 0 ? ' ' : '. ')}
        {lendable > 0 && lent === 0 && t('squads.lendable', { lendable: formatInteger(lendable) })}
      </p>
      {soldiers > 0 && (
        <p className={styles.hint} data-testid="squad-soldiers">
          {t('squads.soldiers', { soldiers: formatInteger(soldiers) })}
        </p>
      )}
    </div>
  );
}
