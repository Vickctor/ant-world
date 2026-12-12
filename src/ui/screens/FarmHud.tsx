import type { HudViewModel } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { Stamp } from '../components/Stamp';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './FarmHud.module.css';

export interface FarmHudProps {
  readonly hud: ViewModelSource<HudViewModel>;
}

/** The farm's heads-up display: phase and colony age now, the five meters from M1-04. */
export function FarmHud({ hud }: FarmHudProps) {
  const { phase, colonyDay, accelerated, bioScale } = useViewModel(hud);
  return (
    <section className={styles.card} aria-label={t('hud.label')}>
      <span className={styles.phase} data-testid="hud-phase">
        {t(`phase.${phase}`)}
      </span>
      <span className={styles.day} data-testid="hud-day">
        {t('hud.colonyDay', { day: formatInteger(colonyDay) })}
      </span>
      {accelerated && (
        <Stamp
          text={t('hud.accelerated')}
          title={t('hud.acceleratedHint', { scale: formatInteger(bioScale) })}
        />
      )}
    </section>
  );
}
