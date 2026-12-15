import type {
  Census,
  HudViewModel,
  NeedMeter,
  WeatherBadge,
} from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ReactNode } from 'react';
import { NeedIcon } from '../components/NeedIcon';
import { Stamp } from '../components/Stamp';
import { WeatherIcon } from '../components/WeatherIcon';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatHour, formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyHud.module.css';

export interface ColonyHudProps {
  readonly hud: ViewModelSource<HudViewModel>;
  /** The settings gear and its page (M1-12), at the end of the headline. */
  readonly tools?: ReactNode;
  /** What hangs under the card: the quiet news of the colony (M2-03). */
  readonly news?: ReactNode;
}

/** The colony's heads-up display: its name, phase, age, tempo, the meters and the weather. */
export function ColonyHud({ hud, tools, news }: ColonyHudProps) {
  const { colonyName, phase, colonyDay, accelerated, bioScale, needs, weather, census } =
    useViewModel(hud);
  return (
    <section className={styles.card} aria-label={t('hud.label')}>
      <div className={styles.headline}>
        {colonyName && (
          <span className={styles.name} title={t('hud.colonyName')} data-testid="hud-colony-name">
            {colonyName}
          </span>
        )}
        <span className={colonyName ? styles.day : styles.name} data-testid="hud-phase">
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
        {tools}
      </div>
      {census && <CensusLine census={census} />}
      {needs.length > 0 && (
        <ul className={styles.needs} aria-label={t('hud.needs')}>
          {needs.map((need) => (
            <Meter key={need.kind} need={need} />
          ))}
        </ul>
      )}
      {weather && <Weather weather={weather} />}
      {news}
    </section>
  );
}

/**
 * How many ants the colony has, and its young by stage (M2-01); after the ants, the room of
 * the nest for ants and young together (M2-07).
 */
function CensusLine({ census }: { readonly census: Census }) {
  const known = census.room > 0;
  const room = known ? ` ${t('hud.room', { room: formatInteger(census.room) })}` : '';
  const used = census.ants + census.eggs + census.larvae + census.pupae;
  const hint = known
    ? t('hud.roomHint', { room: formatInteger(census.room), used: formatInteger(used) })
    : undefined;
  return (
    <p
      className={styles.census}
      title={hint}
      data-testid="hud-census"
      data-ants={census.ants}
      data-room={census.room}
    >
      {t('hud.census', {
        ants: formatInteger(census.ants),
        room,
        eggs: formatInteger(census.eggs),
        larvae: formatInteger(census.larvae),
        pupae: formatInteger(census.pupae),
      })}
    </p>
  );
}

/** The weather now, since when, and the coming hours (M1-09). */
function Weather({ weather }: { readonly weather: WeatherBadge }) {
  const name = t(`weather.kind.${weather.kind}`);
  const since = t('weather.since', { time: formatHour(weather.since) });
  return (
    <section
      className={styles.weather}
      aria-label={t('weather.label')}
      data-testid="hud-weather"
      data-kind={weather.kind}
    >
      <span
        className={styles.now}
        title={weather.sheltering ? `${since}. ${t('weather.sheltering')}` : since}
      >
        <WeatherIcon kind={weather.kind} />
        <span className={styles.weatherName}>{name}</span>
        <span className={styles.since}>{since}</span>
        {weather.forced && <Stamp text={t('weather.forced')} title={t('weather.forcedHint')} />}
        {weather.middayRest && (
          <Stamp text={t('weather.middayRest')} title={t('weather.middayRestHint')} />
        )}
      </span>
      <ol className={styles.forecast} aria-label={t('weather.forecast')}>
        {weather.forecast.map((hour) => {
          const label = t('weather.forecastHour', {
            time: formatHour(hour.at),
            kind: t(`weather.kind.${hour.kind}`),
          });
          return (
            <li key={hour.at} className={styles.hour} data-kind={hour.kind} title={label}>
              <WeatherIcon kind={hour.kind} size={12} />
              <span className={styles.visuallyHidden}>{label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function leftText({ kind, minutesLeft }: NeedMeter): string {
  if (minutesLeft === null) return t('hud.needNotUsed');
  if (minutesLeft < 1) return t('hud.needLeftSoon');
  const time = formatRoughDuration(minutesLeft);
  return kind === 'water' ? t('hud.needLeftWater', { time }) : t('hud.needLeft', { time });
}

function hintOf(need: NeedMeter, name: string, level: string): string {
  const status = t(`hud.needStatus.${need.status}`);
  if (need.kind === 'humidity') {
    return need.level === 0
      ? t('hud.humidityEmpty', { need: name })
      : t('hud.humidityHint', { need: name, level, status });
  }
  if (need.kind === 'cleanliness') {
    if (need.level === 0) return t('hud.cleanlinessEmpty', { need: name });
    if (need.wasteTenthsMg === 0) return t('hud.cleanlinessClean', { need: name, level });
    const waste = formatDecimal(need.wasteTenthsMg / 10);
    return t('hud.cleanlinessHint', { need: name, level, waste });
  }
  return need.level === 0
    ? t('hud.needEmpty', { need: name })
    : t('hud.needHint', { need: name, level, status, left: leftText(need) });
}

function Meter({ need }: { readonly need: NeedMeter }) {
  const name = t(`hud.need.${need.kind}`);
  const level = formatInteger(need.level);
  const hint = hintOf(need, name, level);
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
