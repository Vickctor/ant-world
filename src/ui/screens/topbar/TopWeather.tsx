import type { DewBadge, SeasonBadge, WeatherBadge } from '@application/presenters/HudPresenter';
import { DewIcon } from '../../components/DewIcon';
import { Stamp } from '../../components/Stamp';
import { WeatherIcon } from '../../components/WeatherIcon';
import { formatHour, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import styles from './TopBar.module.css';

/** How many of the coming hours the bar shows. */
const HOURS = 4;

/**
 * The weather in the top bar (ADR-0105): the air's temperature and the weather now, since when
 * and the nest's warmth on hover; the coming hours under small icons; the next dawn's dew.
 */
export function TopWeather(props: {
  readonly weather: WeatherBadge;
  readonly season: SeasonBadge | null;
}) {
  const { weather, season } = props;
  const kind = t(`weather.kind.${weather.kind}`);
  const since = t('weather.since', { time: formatHour(weather.since) });
  const nest = season?.nestC ?? null;
  const hint = [
    `${kind}, ${since}`,
    weather.sheltering ? t('weather.sheltering') : '',
    season ? t('season.airHint') : '',
    nest !== null ? t('season.nest', { degrees: formatInteger(nest) }) : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <section
      className={styles.weather}
      aria-label={t('weather.label')}
      data-testid="hud-weather"
      data-kind={weather.kind}
    >
      <span className={styles.now} title={hint}>
        {season ? (
          <span data-testid="hud-air">
            {t('layout.top.weatherNow', {
              degrees: formatInteger(season.airC),
              kind: kind.toLowerCase(),
            })}
          </span>
        ) : (
          <span>{kind}</span>
        )}
        {nest !== null && (
          <span className={styles.hidden} data-testid="hud-nest-temp">
            {t('season.nest', { degrees: formatInteger(nest) })}
          </span>
        )}
      </span>
      <Marks weather={weather} tooCold={season?.tooCold ?? false} />
      <ol className={styles.hours} aria-label={t('weather.forecast')}>
        {weather.forecast.slice(0, HOURS).map((hour) => {
          const name = t(`weather.kind.${hour.kind}`);
          const time = formatHour(hour.at);
          const label = hour.dew
            ? t('weather.forecastHourDew', { time, kind: name })
            : t('weather.forecastHour', { time, kind: name });
          return (
            <li key={hour.at} className={styles.hour} data-kind={hour.kind} title={label}>
              <WeatherIcon kind={hour.kind} size={18} />
              <span aria-hidden="true">{time.slice(0, 2)}</span>
              <span className={styles.hidden}>{label}</span>
            </li>
          );
        })}
      </ol>
      {weather.dew && <Dew dew={weather.dew} />}
    </section>
  );
}

function Marks({ weather, tooCold }: { weather: WeatherBadge; tooCold: boolean }) {
  return (
    <>
      {weather.forced && <Stamp text={t('weather.forced')} title={t('weather.forcedHint')} />}
      {weather.middayRest && (
        <Stamp text={t('weather.middayRest')} title={t('weather.middayRestHint')} />
      )}
      {tooCold && <Stamp text={t('weather.cold')} title={t('weather.coldHint')} />}
    </>
  );
}

function Dew({ dew }: { readonly dew: DewBadge }) {
  const times = { from: formatHour(dew.from), until: formatHour(dew.until) };
  const text = dew.now ? t('weather.dewNow') : t(`weather.dew.${dew.level}`);
  const hint = dew.now
    ? t('weather.dewNowHint')
    : dew.level === 'none'
      ? t('weather.dewNoneHint')
      : t(dew.level === 'full' ? 'weather.dewHint' : 'weather.dewSomeHint', times);
  return (
    <span
      className={styles.dew}
      data-testid="hud-dew"
      data-level={dew.now ? 'now' : dew.level}
      title={`${text}. ${hint}`}
    >
      <DewIcon size={14} />
    </span>
  );
}
