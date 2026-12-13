import type { HudViewModel, NeedMeter } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { NeedIcon } from '../components/NeedIcon';
import { Stamp } from '../components/Stamp';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyHud.module.css';

export interface ColonyHudProps {
  readonly hud: ViewModelSource<HudViewModel>;
}

/** The colony's heads-up display: phase, colony age, tempo and the stores' meters. */
export function ColonyHud({ hud }: ColonyHudProps) {
  const { phase, colonyDay, accelerated, bioScale, needs } = useViewModel(hud);
  return (
    <section className={styles.card} aria-label={t('hud.label')}>
      <div className={styles.headline}>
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
      </div>
      {needs.length > 0 && (
        <ul className={styles.needs} aria-label={t('hud.needs')}>
          {needs.map((need) => (
            <Meter key={need.kind} need={need} />
          ))}
        </ul>
      )}
    </section>
  );
}

function leftText({ minutesLeft }: NeedMeter): string {
  if (minutesLeft === null) return t('hud.needNotUsed');
  if (minutesLeft < 1) return t('hud.needLeftSoon');
  return t('hud.needLeft', { time: formatRoughDuration(minutesLeft) });
}

function Meter({ need }: { readonly need: NeedMeter }) {
  const name = t(`hud.need.${need.kind}`);
  const level = formatInteger(need.level);
  const hint =
    need.level === 0
      ? t('hud.needEmpty', { need: name })
      : t('hud.needHint', {
          need: name,
          level,
          status: t(`hud.needStatus.${need.status}`),
          left: leftText(need),
        });
  return (
    <li
      className={styles.need}
      data-status={need.status}
      data-testid={`hud-need-${need.kind}`}
      title={hint}
    >
      <NeedIcon kind={need.kind} />
      <meter
        className={styles.bar}
        min={0}
        max={100}
        value={need.level}
        aria-label={name}
        aria-valuetext={hint}
      />
      <span className={styles.level}>{t('units.percent', { value: level })}</span>
    </li>
  );
}
