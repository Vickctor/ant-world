import type { DewBadge, ForecastHour } from '@application/presenters/HudPresenter';
import { DewIcon } from '../components/DewIcon';
import { WeatherIcon } from '../components/WeatherIcon';
import { formatHour } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyHud.module.css';

export interface WeatherForecastProps {
  readonly forecast: readonly ForecastHour[];
  readonly dew: DewBadge | null;
}

/**
 * The coming hours' weather (M1-09), a dewdrop on the hours with dew, and what the next dawn
 * brings (M5-02d, ADR-0092): dew, a little, or none.
 */
export function WeatherForecast({ forecast, dew }: WeatherForecastProps) {
  return (
    <>
      <ol className={styles.forecast} aria-label={t('weather.forecast')}>
        {forecast.map((hour) => {
          const kind = t(`weather.kind.${hour.kind}`);
          const time = formatHour(hour.at);
          const label = hour.dew
            ? t('weather.forecastHourDew', { time, kind })
            : t('weather.forecastHour', { time, kind });
          return (
            <li key={hour.at} className={styles.hour} data-kind={hour.kind} title={label}>
              <WeatherIcon kind={hour.kind} size={12} />
              {hour.dew && (
                <span className={styles.dewMark}>
                  <DewIcon size={8} />
                </span>
              )}
              <span className={styles.visuallyHidden}>{label}</span>
            </li>
          );
        })}
      </ol>
      {dew && <DewLine dew={dew} />}
    </>
  );
}

function DewLine({ dew }: { readonly dew: DewBadge }) {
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
      title={hint}
    >
      <DewIcon size={10} />
      {text}
    </span>
  );
}
