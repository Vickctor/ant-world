import type { DigController } from '@application/controllers/DigController';
import type {
  ChamberSuggestionPresenter,
  ChamberSuggestionViewModel,
} from '@application/presenters/ChamberSuggestionPresenter';
import type { DigViewModel } from '@application/presenters/DigPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useState } from 'react';
import { useDisarm } from '../hooks/useDisarm';
import { useViewModel } from '../hooks/useViewModel';
import { t } from '../i18n/t';
import styles from './ChamberSuggestionCard.module.css';

export interface ChamberSuggestionCardProps {
  readonly source: ViewModelSource<ChamberSuggestionViewModel> &
    Pick<ChamberSuggestionPresenter, 'dismiss'>;
  readonly panel: ViewModelSource<DigViewModel>;
  readonly controller: DigController;
  /** Arming the tool shows the nest slice, where the chamber is marked. */
  readonly onArm: () => void;
}

/**
 * The line suggesting a new chamber (M3-02d, ADR-0059), among the news under the colony's card.
 * Its button arms the chamber tool in the nest slice; the line then says what to click, and why
 * a place was refused, as the colony panel may be closed.
 */
export function ChamberSuggestionCard(props: ChamberSuggestionCardProps) {
  const { source, panel, controller, onArm } = props;
  const { suggestion } = useViewModel(source);
  const { armed, rejection } = useViewModel(panel);
  /** The tool was armed from here: only then is a refusal this line's. */
  const [asked, setAsked] = useState(false);
  const marking = suggestion !== null && armed === suggestion.purpose;
  useDisarm(marking, controller);
  if (!suggestion) return null;
  const { purpose, reason } = suggestion;
  const start = () => {
    setAsked(true);
    controller.arm(purpose);
    onArm();
  };
  return (
    <section
      className={styles.line}
      aria-label={t('chamber.suggest.label')}
      data-testid="chamber-suggestion"
      data-reason={reason}
    >
      <p className={styles.text}>
        {t(marking ? 'directives.digMarks.toolHint' : `chamber.suggest.reason.${reason}`)}
      </p>
      {asked && rejection && !marking && (
        <p className={styles.refused} data-testid="chamber-suggestion-refused">
          {t('directives.rejected', { reason: t(`rejection.${rejection}`) })}
        </p>
      )}
      <div className={styles.buttons}>
        {marking ? (
          <button type="button" className={styles.button} onClick={() => controller.arm(null)}>
            {t('directives.cancel')}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={styles.mark}
              onClick={start}
              data-testid="chamber-suggestion-mark"
            >
              {t('chamber.suggest.mark')}
            </button>
            <button
              type="button"
              className={styles.button}
              title={t('chamber.suggest.notNowHint')}
              onClick={() => source.dismiss()}
              data-testid="chamber-suggestion-not-now"
            >
              {t('chamber.suggest.notNow')}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
