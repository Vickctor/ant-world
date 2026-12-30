import {
  TIME_OF_DAY_PRESETS,
  type TimeOfDayPreset,
} from '@application/controllers/DebugController';
import type { DebugViewModel as View } from '@application/presenters/DebugPresenter';
import { WEATHER_KINDS } from '@domain/climate/Weather';
import { formatInteger, formatMinuteOfDay, formatPrecise } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

/** The time of day (M1-12): it can be held at dawn, morning, noon, dusk or midnight. */
export function DayGroup(props: {
  day: NonNullable<View['day']>;
  onSet: (preset: TimeOfDayPreset | null) => void;
}) {
  const { day } = props;
  const time = formatMinuteOfDay(day.minute);
  const phase = t(`debug.dayPhase.${day.phase}`);
  const dew = formatPrecise(day.dew);
  const share = formatInteger(day.outsideShare * 100);
  return (
    <Group title={t('debug.day')}>
      <Value label={t('debug.dayNow')} testId="debug-day" raw={day.minute}>
        <span data-phase={day.phase}>
          {t(day.held ? 'debug.dayHeld' : 'debug.dayValue', { time, phase })}
        </span>
      </Value>
      <Value label={t('debug.dayEffects')} testId="debug-day-effects">
        {day.follow
          ? t(day.middayRest ? 'debug.dayEffectsRest' : 'debug.dayEffectsValue', { dew, share })
          : t('debug.dayFollowOff', { dew })}
      </Value>
      <Choice label={t('debug.setTimeOfDay')}>
        <button
          type="button"
          data-testid="debug-time-real"
          aria-pressed={!day.held}
          onClick={() => props.onSet(null)}
        >
          {t('debug.timeOfDay.real')}
        </button>
        {TIME_OF_DAY_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            data-testid={`debug-time-${preset}`}
            onClick={() => props.onSet(preset)}
          >
            {t(`debug.timeOfDay.${preset}`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

/** The weather and the soil (M1-09); the weather can be held at any kind. */
export function ClimateGroup(props: {
  climate: NonNullable<View['climate']>;
  onSet: (kind: (typeof WEATHER_KINDS)[number] | null) => void;
  onStorm: () => void;
  onFeast: () => void;
  onWeb: () => void;
  onBird: (hungry: boolean) => void;
  onWilds: () => void;
}) {
  const { climate } = props;
  const name = t(`weather.kind.${climate.kind}`);
  return (
    <Group title={t('debug.weather')}>
      <Value label={t('debug.weatherNow')} testId="debug-weather">
        <span data-kind={climate.kind}>
          {climate.forced ? t('debug.weatherForced', { kind: name }) : name}
        </span>
      </Value>
      <Value label={t('debug.groundMoisture')} testId="debug-ground-moisture" raw={climate.ground}>
        {formatPrecise(climate.ground)}
      </Value>
      <Value label={t('debug.chamberMoisture')} testId="debug-chamber-moisture" raw={climate.brood}>
        {t('debug.moistureValue', {
          brood: formatPrecise(climate.brood),
          store: formatPrecise(climate.store),
        })}
      </Value>
      <Choice label={t('debug.cloudburst')}>
        <button type="button" data-testid="debug-cloudburst" onClick={props.onStorm}>
          {t('debug.cloudburstButton')}
        </button>
        <button type="button" data-testid="debug-feast" onClick={props.onFeast}>
          {t('debug.feastButton')}
        </button>
        <button type="button" data-testid="debug-web" onClick={props.onWeb}>
          {t('debug.webButton')}
        </button>
        <button type="button" data-testid="debug-bird" onClick={() => props.onBird(false)}>
          {t('debug.birdButton')}
        </button>
        <button type="button" data-testid="debug-hungry-bird" onClick={() => props.onBird(true)}>
          {t('debug.hungryBirdButton')}
        </button>
        <button type="button" data-testid="debug-wilds" onClick={props.onWilds}>
          {t('debug.wildsButton')}
        </button>
      </Choice>
      <Choice label={t('debug.setWeather')}>
        <button
          type="button"
          data-testid="debug-weather-auto"
          aria-pressed={climate.forced === null}
          onClick={() => props.onSet(null)}
        >
          {t('debug.weatherAuto')}
        </button>
        {WEATHER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-weather-${kind}`}
            aria-pressed={climate.forced === kind}
            onClick={() => props.onSet(kind)}
          >
            {t(`weather.kind.${kind}`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}
