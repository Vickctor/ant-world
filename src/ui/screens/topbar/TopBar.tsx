import type { HudViewModel, SeasonBadge } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { Stamp } from '../../components/Stamp';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './TopBar.module.css';
import { TopWeather } from './TopWeather';

export interface TopBarProps {
  readonly hud: ViewModelSource<HudViewModel>;
  /** The garden's clock and the speeds. */
  readonly time?: ReactNode;
  /** The sound and the settings, at the right end. */
  readonly tools?: ReactNode;
}

/**
 * The top bar (ADR-0105): the colony's name, day and season; the weather and the coming
 * hours; the clock, the speeds, the sound and the settings. The pages open from the console's
 * dock (M5-02j).
 */
export function TopBar(props: TopBarProps) {
  const hud = useViewModel(props.hud);
  return (
    <section className={styles.bar} aria-label={t('layout.top.label')}>
      <Title hud={hud} />
      {hud.weather && <TopWeather weather={hud.weather} season={hud.season} />}
      <div className={styles.right}>
        {props.time}
        <section className={styles.tools} aria-label={t('layout.top.tools')}>
          {props.tools}
        </section>
      </div>
    </section>
  );
}

function Title({ hud }: { hud: HudViewModel }) {
  const { colonyName, phase, colonyDay, season, accelerated, bioScale } = hud;
  return (
    <div className={styles.title}>
      {colonyName && (
        <span className={styles.name} title={t('hud.colonyName')} data-testid="hud-colony-name">
          {colonyName}
        </span>
      )}
      <span className={colonyName ? styles.day : styles.name} data-testid="hud-phase">
        {t(`phase.${phase}`)}
      </span>
      <span className={styles.day}>
        <span data-testid="hud-day">{t('hud.colonyDay', { day: formatInteger(colonyDay) })}</span>
        {season && <SeasonName season={season} />}
      </span>
      {accelerated && (
        <Stamp
          text={t('hud.accelerated')}
          title={t('hud.acceleratedHint', { scale: formatInteger(bioScale) })}
        />
      )}
    </div>
  );
}

type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** The season's third (M4-01), with the garden's date on hover. */
function SeasonName({ season }: { readonly season: SeasonBadge }) {
  const date = t('season.date', {
    month: t(`season.month.m${season.month as MonthNumber}`),
    day: formatInteger(season.dayOfMonth),
  });
  return (
    <span
      title={t('season.dateHint', { date })}
      data-testid="hud-season"
      data-season={season.season}
    >
      {`, ${t(`season.part.${season.season}.${season.part}`).toLowerCase()}`}
    </span>
  );
}
