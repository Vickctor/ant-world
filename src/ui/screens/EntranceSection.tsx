import type {
  EntranceNews,
  EntrancePresenter,
  EntranceViewModel,
} from '@application/presenters/EntrancePresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { RescueSection } from './RescueSection';
import styles from './SquadPanel.module.css';

export interface EntranceSectionProps {
  readonly entrance: ViewModelSource<EntranceViewModel> &
    Pick<EntrancePresenter, 'toggle' | 'toggleRescue' | 'toggleAuto'>;
}

/**
 * The nest entrance (MS-07, ADR-0073): the button that seals it or opens it, beside the alarm;
 * a card while it is shut or rain runs in, and what became of it; the rescue of the young and
 * the self-closing entrance's switch below it (MS-07b).
 */
export function EntranceSection({ entrance }: EntranceSectionProps) {
  const model = useViewModel(entrance);
  const toggle = useCallback(() => entrance.toggle(), [entrance]);
  useKey('l', model.available ? toggle : null);
  if (!model.available) return null;
  const { phase, news, flooding } = model;
  const closed = phase === 'closing' || phase === 'sealed';
  return (
    <>
      {flooding && (
        <p className={styles.card} role="alert" data-testid="entrance-flooding">
          <span className={styles.warning}>{t('entrance.flooding')}</span>
        </p>
      )}
      {news && (
        <p className={styles.card} role="status" data-testid="entrance-news" data-kind={news.kind}>
          {newsText(news)}
        </p>
      )}
      {phase !== 'open' && (
        <p className={styles.card} role="status" data-testid="entrance-state" data-phase={phase}>
          {stateText(model)}
        </p>
      )}
      <button
        type="button"
        className={styles.open}
        aria-pressed={closed}
        title={t(closed ? 'entrance.openHint' : 'entrance.sealHint')}
        data-testid="entrance-toggle"
        onClick={toggle}
      >
        {t(closed ? 'entrance.open' : 'entrance.seal')}
      </button>
      <RescueSection entrance={entrance} model={model} />
    </>
  );
}

function stateText({ phase, minutesLeft, filled, byColony }: EntranceViewModel): string {
  const minutes = minutesLeft === null ? '' : formatInteger(minutesLeft);
  if (byColony && phase === 'sealed') return t('entrance.state.sealedByColony');
  if (phase === 'closing') {
    return minutesLeft === null
      ? t('entrance.state.gathering')
      : t('entrance.state.filling', { percent: formatInteger(filled), minutes });
  }
  if (phase === 'opening') return t('entrance.state.opening', { minutes });
  return minutesLeft === null
    ? t('entrance.state.sealedRain')
    : t('entrance.state.sealed', { minutes });
}

function newsText({ kind, count }: EntranceNews): string {
  return t(`entrance.news.${kind}`, { count: formatInteger(count) });
}
