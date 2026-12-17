import type {
  GaugeNote,
  GaugesPresenter,
  GaugesViewModel,
} from '@application/presenters/GaugesPresenter';
import type {
  Census,
  HudViewModel,
  NeedMeter,
  SeasonBadge,
  WeatherBadge,
} from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { type ReactNode, useState } from 'react';
import { NeedIcon } from '../components/NeedIcon';
import { Stamp } from '../components/Stamp';
import { WeatherIcon } from '../components/WeatherIcon';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatHour, formatInteger, formatRoughDuration } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyHud.module.css';
import { GaugeBubble } from './GaugeBubble';

export interface ColonyHudProps {
  readonly hud: ViewModelSource<HudViewModel>;
  /** The settings gear and its page (M1-12), at the end of the headline. */
  readonly tools?: ReactNode;
  /** Pause and the speeds (MS-01), under the headline. */
  readonly time?: ReactNode;
  /** What hangs under the card: the quiet news of the colony (M2-03). */
  readonly news?: ReactNode;
  /** The gauges explained (M2-07e): a click on a meter opens its bubble. */
  readonly gauges?: ViewModelSource<GaugesViewModel> & Pick<GaugesPresenter, 'open'>;
}

const NO_GAUGES: GaugesViewModel = { notes: [], news: null, kid: false };
const NO_SOURCE: ViewModelSource<GaugesViewModel> = {
  subscribe: () => () => {},
  getSnapshot: () => NO_GAUGES,
};

/** The colony's heads-up display: its name, phase, age, tempo, the meters and the weather. */
export function ColonyHud({ hud, tools, time, news, gauges }: ColonyHudProps) {
  const { colonyName, phase, colonyDay, accelerated, bioScale, needs, weather, census, season } =
    useViewModel(hud);
  const explained = useViewModel(gauges ?? NO_SOURCE);
  const [open, setOpen] = useState<NeedMeter['kind'] | null>(null);
  const toggle = (kind: NeedMeter['kind']) => {
    setOpen((current) => (current === kind ? null : kind));
    gauges?.open(kind);
  };
  const openNeed = needs.find((need) => need.kind === open);
  const openNote = explained.notes.find((note) => note.kind === open);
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
        {season && <SeasonName season={season} />}
        {accelerated && (
          <Stamp
            text={t('hud.accelerated')}
            title={t('hud.acceleratedHint', { scale: formatInteger(bioScale) })}
          />
        )}
        {tools}
      </div>
      {time}
      {census && <CensusLine census={census} />}
      {needs.length > 0 && (
        <ul className={styles.needs} aria-label={t('hud.needs')}>
          {needs.map((need) => (
            <Meter
              key={need.kind}
              need={need}
              note={explained.notes.find((note) => note.kind === need.kind)}
              onToggle={gauges ? () => toggle(need.kind) : undefined}
            />
          ))}
        </ul>
      )}
      {explained.news && open !== explained.news.kind && (
        <GaugeNews
          kind={explained.news.kind}
          level={explained.news.level}
          onOpen={() => toggle(explained.news?.kind ?? 'sugar')}
        />
      )}
      {openNeed && openNote && (
        <GaugeBubble
          note={openNote}
          hint={hintOf(openNeed, t(`hud.need.${openNeed.kind}`), formatInteger(openNeed.level))}
          kid={explained.kid}
          onClose={() => setOpen(null)}
        />
      )}
      {weather && (
        <Weather
          weather={weather}
          airC={season?.airC ?? null}
          nestC={season?.nestC ?? null}
          tooCold={season?.tooCold ?? false}
        />
      )}
      {news}
    </section>
  );
}

/**
 * How many ants the colony has, and its young by stage (M2-01); after the ants, the room of
 * the nest for the grown ants (M2-07; the young have the brood chambers, M3-02c).
 */
function CensusLine({ census }: { readonly census: Census }) {
  const known = census.room > 0;
  const room = known ? ` ${t('hud.room', { room: formatInteger(census.room) })}` : '';
  const young = census.eggs + census.larvae + census.pupae;
  const hint = known
    ? t('hud.roomHint', {
        room: formatInteger(census.room),
        used: formatInteger(census.ants),
        youngRoom: formatInteger(census.youngRoom),
        young: formatInteger(young),
      })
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
/** The season's third (M4-01), with the garden's date on hover. */
function SeasonName({ season }: { readonly season: SeasonBadge }) {
  const date = t('season.date', {
    month: t(`season.month.m${season.month as MonthNumber}`),
    day: formatInteger(season.dayOfMonth),
  });
  return (
    <span
      className={styles.day}
      title={t('season.dateHint', { date })}
      data-testid="hud-season"
      data-season={season.season}
    >
      {t(`season.part.${season.season}.${season.part}`)}
    </span>
  );
}

type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

function Weather(props: {
  readonly weather: WeatherBadge;
  readonly airC: number | null;
  readonly nestC: number | null;
  readonly tooCold: boolean;
}) {
  const { weather, airC, nestC, tooCold } = props;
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
        {airC !== null && (
          <span className={styles.since} title={t('season.airHint')} data-testid="hud-air">
            {t('season.air', { degrees: formatInteger(airC) })}
          </span>
        )}
        {nestC !== null && (
          <span className={styles.since} title={t('season.nestHint')} data-testid="hud-nest-temp">
            {t('season.nest', { degrees: formatInteger(nestC) })}
          </span>
        )}
        {weather.forced && <Stamp text={t('weather.forced')} title={t('weather.forcedHint')} />}
        {weather.middayRest && (
          <Stamp text={t('weather.middayRest')} title={t('weather.middayRestHint')} />
        )}
        {tooCold && <Stamp text={t('weather.cold')} title={t('weather.coldHint')} />}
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

/** A gauge's new, worse level, once (M2-07e): a click opens its bubble. */
function GaugeNews(props: {
  kind: NeedMeter['kind'];
  level: GaugeNote['level'];
  onOpen: () => void;
}) {
  const text = t('gauges.news', {
    need: t(`hud.need.${props.kind}`),
    level: t(`gauges.level.${props.level}`).toLowerCase(),
  });
  return (
    <button
      type="button"
      className={styles.gaugeNews}
      onClick={props.onOpen}
      data-testid="gauge-news"
    >
      {text}
    </button>
  );
}

function Meter(props: {
  readonly need: NeedMeter;
  readonly note: GaugeNote | undefined;
  readonly onToggle: (() => void) | undefined;
}) {
  const { need, note, onToggle } = props;
  const name = t(`hud.need.${need.kind}`);
  const level = formatInteger(need.level);
  const hint = hintOf(need, name, level);
  return (
    <li
      className={styles.need}
      data-status={need.status}
      data-gauge={note?.level}
      data-testid={`hud-need-${need.kind}`}
      title={hint}
    >
      {onToggle && (
        <button
          type="button"
          className={styles.explain}
          onClick={onToggle}
          aria-label={t('gauges.open', { need: name })}
          data-testid={`hud-need-${need.kind}-explain`}
        />
      )}
      {note?.dot && (
        <span className={styles.dot} title={t('gauges.newLevel')} data-testid="gauge-dot" />
      )}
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
