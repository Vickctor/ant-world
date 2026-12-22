import type { HudViewModel, SeasonBadge } from '@application/presenters/HudPresenter';
import type { UpgradesViewModel } from '@application/presenters/UpgradesPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { Stamp } from '../../components/Stamp';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './TopBar.module.css';
import { TopWeather } from './TopWeather';

/** The pages the top bar opens over the console (ADR-0105). */
export type TopPage = 'upgrades' | 'buildings' | null;

export interface TopBarProps {
  readonly hud: ViewModelSource<HudViewModel>;
  /** The upgrades, for the points on their tab; omitted where none can be made. */
  readonly upgrades?: ViewModelSource<UpgradesViewModel>;
  /** Whether the buildings page can open. */
  readonly buildings: boolean;
  readonly page: TopPage;
  readonly onPage: (page: TopPage) => void;
  /** The garden's clock and the speeds. */
  readonly time?: ReactNode;
  /** The book, the sound and the settings, at the right end. */
  readonly tools?: ReactNode;
}

/**
 * The top bar (ADR-0105): the colony's name, day and season; the upgrades and the buildings;
 * the weather and the coming hours; the clock, the speeds, the book, the sound and the settings.
 */
export function TopBar(props: TopBarProps) {
  const hud = useViewModel(props.hud);
  return (
    <section className={styles.bar} aria-label={t('layout.top.label')}>
      <Title hud={hud} />
      <nav className={styles.tabs} aria-label={t('layout.top.pages')}>
        {props.upgrades && (
          <UpgradesTab upgrades={props.upgrades} page={props.page} onPage={props.onPage} />
        )}
        {props.buildings && (
          <Tab
            label={t('layout.top.buildings')}
            on={props.page === 'buildings'}
            testId="buildings-sheet-open"
            onClick={() => props.onPage(props.page === 'buildings' ? null : 'buildings')}
          />
        )}
      </nav>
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

function UpgradesTab(props: {
  upgrades: ViewModelSource<UpgradesViewModel>;
  page: TopPage;
  onPage: (page: TopPage) => void;
}) {
  const model = useViewModel(props.upgrades);
  if (!model.ready) return null;
  const on = props.page === 'upgrades';
  const points = formatInteger(model.points);
  return (
    <Tab
      label={t('layout.top.upgrades')}
      on={on}
      testId="upgrades-sheet"
      marked={model.building !== null}
      badge={model.points > 0 ? t('layout.top.points', { points }) : null}
      badgeHint={t('layout.top.pointsHint', { points })}
      onClick={() => props.onPage(on ? null : 'upgrades')}
    />
  );
}

function Tab(props: {
  label: string;
  on: boolean;
  testId: string;
  onClick: () => void;
  marked?: boolean;
  badge?: string | null;
  badgeHint?: string;
}) {
  return (
    <button
      type="button"
      className={styles.tab}
      aria-expanded={props.on}
      aria-current={props.on ? 'page' : undefined}
      data-marked={props.marked || undefined}
      data-testid={props.testId}
      onClick={props.onClick}
    >
      {props.label}
      {props.badge && (
        <span className={styles.badge} title={props.badgeHint}>
          {props.badge}
        </span>
      )}
    </button>
  );
}
