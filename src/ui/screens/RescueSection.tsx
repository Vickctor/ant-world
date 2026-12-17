import type {
  EntrancePresenter,
  EntranceViewModel,
} from '@application/presenters/EntrancePresenter';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './SquadPanel.module.css';

export interface RescueSectionProps {
  readonly entrance: Pick<EntrancePresenter, 'toggleRescue' | 'toggleAuto'>;
  readonly model: EntranceViewModel;
}

/**
 * The rescue of the young (MS-07b, ADR-0075): the button that has them carried down to the
 * deepest safe chamber or back, a card while it lasts, and the self-closing entrance's switch
 * once it is built.
 */
export function RescueSection({ entrance, model }: RescueSectionProps) {
  const toggle = useCallback(() => entrance.toggleRescue(), [entrance]);
  const toggleAuto = useCallback(() => entrance.toggleAuto(), [entrance]);
  const usable = model.rescueTo !== null;
  useKey('m', usable ? toggle : null);
  const { rescue, auto } = model;
  return (
    <>
      {rescue && (
        <p className={styles.card} role="status" data-testid="rescue-state">
          {rescueText(model)}
        </p>
      )}
      <button
        type="button"
        className={styles.open}
        aria-pressed={rescue !== null}
        disabled={!usable}
        title={rescue ? t('rescue.stopHint') : startHint(model)}
        data-testid="rescue-toggle"
        onClick={toggle}
      >
        {t(rescue ? 'rescue.stop' : 'rescue.start')}
      </button>
      {auto !== 'locked' && (
        <label className={styles.line} title={t('rescue.autoHint')}>
          <input
            type="checkbox"
            checked={auto === 'on'}
            onChange={toggleAuto}
            data-testid="auto-seal-toggle"
          />{' '}
          {t('rescue.auto')}
        </label>
      )}
    </>
  );
}

function startHint({ rescueTo }: EntranceViewModel): string {
  if (!rescueTo) return t('rescue.startHint');
  const where = t(`rescue.to.${rescueTo.purpose}`);
  return `${t('rescue.startHint')} ${t(rescueTo.safe ? 'rescue.where' : 'rescue.whereShallow', { where })}`;
}

function rescueText({ rescue, rescueTo }: EntranceViewModel): string {
  if (!rescue) return '';
  const where = rescueTo ? t(`rescue.to.${rescueTo.purpose}`) : '';
  const first = rescue.byColony ? 'rescue.state.byColony' : 'rescue.state.carrying';
  const head =
    rescue.left > 0
      ? t(first, { where, count: formatInteger(rescue.left) })
      : t('rescue.state.down', { where });
  const tail =
    rescue.minutesLeft === null
      ? t('rescue.state.whileRain')
      : t('rescue.state.back', { minutes: formatInteger(rescue.minutesLeft) });
  return `${head} ${tail}`;
}
