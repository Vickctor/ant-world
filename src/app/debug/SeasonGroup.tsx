import type { SeasonDebugModel } from '@application/presenters/seasonDebug';
import { SEASONS, type Season } from '@domain/time/Season';
import { formatDecimal, formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group, Value } from './debugParts';

/** The game's year (M4-01): the date, the season and the air; the date can be shifted. */
export function SeasonGroup(props: {
  season: SeasonDebugModel;
  onSet: (season: Season | null) => void;
}) {
  const { season } = props;
  const date = t('season.date', {
    month: t(`season.month.m${season.month as MonthNumber}`),
    day: formatInteger(season.dayOfMonth),
  });
  return (
    <Group title={t('debug.season')}>
      <Value label={t('debug.seasonNow')} testId="debug-season">
        {t(season.shifted ? 'debug.seasonShifted' : 'debug.seasonValue', {
          date,
          part: t(`season.part.${season.season}.${season.part}`),
          year: t(`newGame.yearName.${season.mode}`),
        })}
      </Value>
      <Value label={t('debug.air')} testId="debug-air" raw={season.airC}>
        {t('season.air', { degrees: formatDecimal(season.airC) })}
      </Value>
      <Choice label={t('debug.setSeason')}>
        <button
          type="button"
          data-testid="debug-season-real"
          aria-pressed={!season.shifted}
          onClick={() => props.onSet(null)}
        >
          {t('debug.seasonReal')}
        </button>
        {SEASONS.map((name) => (
          <button
            key={name}
            type="button"
            data-testid={`debug-season-${name}`}
            onClick={() => props.onSet(name)}
          >
            {t(`season.name.${name}`)}
          </button>
        ))}
      </Choice>
    </Group>
  );
}

type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
