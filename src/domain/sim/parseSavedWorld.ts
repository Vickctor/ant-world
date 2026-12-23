import type { SavedMoisture } from '../climate/Moisture';
import type { SavedMoistureField } from '../climate/MoistureField';
import { isWeatherKind, type SavedWeather, type WeatherKind } from '../climate/Weather';
import { parseStorm } from '../story/parseSavedStory';
import { MINUTES_PER_DAY, type SavedDay } from '../time/DayCycle';
import { DAYS_PER_YEAR } from '../time/Season';
import type { SavedSeason } from '../time/SeasonClock';
import type { SavedAphids } from '../world/AphidColony';
import { type FoodItemData, isFoodKind } from '../world/FoodItem';
import type { SavedFood } from './SaveGame';
import {
  finite,
  finiteInteger,
  list,
  nonNegative,
  nonNegativeInteger,
  positiveInteger,
  record,
  SaveFormatError,
} from './saveFields';

/** The garden's weather in the save (M2-02b split: the garden's parts are parsed here). */
export function parseWeather(raw: unknown): SavedWeather | null {
  if (raw === null) return null;
  const weather = record(raw, 'world.weather');
  const slot =
    weather.slot === null ? null : nonNegativeInteger(weather.slot, 'world.weather.slot');
  if (!isWeatherKind(weather.kind)) {
    throw new SaveFormatError('world.weather.kind', `unknown weather ${String(weather.kind)}`);
  }
  if (weather.forced !== null && !isWeatherKind(weather.forced)) {
    throw new SaveFormatError('world.weather.forced', `unknown weather ${String(weather.forced)}`);
  }
  const history = list(weather.history, 'world.weather.history').map((kind, k): WeatherKind => {
    if (!isWeatherKind(kind)) {
      throw new SaveFormatError(`world.weather.history.${k}`, `unknown weather ${String(kind)}`);
    }
    return kind;
  });
  if (slot !== null && history.length > slot + 1) {
    throw new SaveFormatError('world.weather.history', 'reaches back before the first hour');
  }
  return {
    slot,
    kind: weather.kind,
    since: nonNegative(weather.since, 'world.weather.since'),
    history,
    forced: weather.forced,
    storm: parseStorm(weather.storm ?? null),
  };
}

export function parseMoisture(raw: unknown): SavedMoisture | null {
  if (raw === null) return null;
  const moisture = record(raw, 'world.moisture');
  const lastSlot =
    moisture.lastSlot === null ? null : finiteInteger(moisture.lastSlot, 'world.moisture.lastSlot');
  return {
    lastSlot,
    surface: parseMoistureField(moisture.surface, 'world.moisture.surface'),
    nest: parseMoistureField(moisture.nest, 'world.moisture.nest'),
    snowMm: nonNegative(moisture.snowMm, 'world.moisture.snowMm'),
  };
}

/** The debug panel's date shift (M4-01): whole or fractional days within a year. */
export function parseSeason(raw: unknown): SavedSeason | null {
  if (raw === null) return null;
  const season = record(raw, 'world.season');
  const shiftDays = finite(season.shiftDays, 'world.season.shiftDays');
  if (shiftDays < 0 || shiftDays >= DAYS_PER_YEAR) {
    throw new SaveFormatError('world.season.shiftDays', 'must be within a year');
  }
  return { shiftDays };
}

export function parseDay(raw: unknown): SavedDay | null {
  if (raw === null) return null;
  const day = record(raw, 'world.day');
  if (typeof day.follow !== 'boolean') {
    throw new SaveFormatError('world.day.follow', 'must be true or false');
  }
  let overrideMin: number | null = null;
  if (day.overrideMin !== null) {
    overrideMin = finite(day.overrideMin, 'world.day.overrideMin');
    if (overrideMin < 0 || overrideMin >= MINUTES_PER_DAY) {
      throw new SaveFormatError('world.day.overrideMin', 'must be a minute of the day');
    }
  }
  return { follow: day.follow, overrideMin };
}

function parseMoistureField(raw: unknown, path: string): SavedMoistureField {
  const field = record(raw, path);
  const cols = positiveInteger(field.cols, `${path}.cols`);
  const rows = positiveInteger(field.rows, `${path}.rows`);
  const values = list(field.values, `${path}.values`).map((value, k) => {
    const v = finite(value, `${path}.values.${k}`);
    if (v < 0 || v > 1) throw new SaveFormatError(`${path}.values.${k}`, 'must be 0 … 1');
    return v;
  });
  if (values.length !== cols * rows) {
    throw new SaveFormatError(`${path}.values`, `must hold ${cols * rows} numbers`);
  }
  return { cols, rows, values };
}

export function parseFood(raw: unknown): SavedFood | null {
  if (raw === null) return null;
  const food = record(raw, 'world.food');
  const lastSlot =
    food.lastSlot === null ? null : nonNegativeInteger(food.lastSlot, 'world.food.lastSlot');
  const list = food.items;
  if (!Array.isArray(list)) {
    throw new SaveFormatError('world.food.items', 'must be a list');
  }
  let previousId = -1;
  const items = list.map((value: unknown, i): FoodItemData => {
    const path = `world.food.items.${i}`;
    const item = record(value, path);
    const id = nonNegativeInteger(item.id, `${path}.id`);
    if (id <= previousId) {
      throw new SaveFormatError(`${path}.id`, 'must grow along the list');
    }
    previousId = id;
    if (!isFoodKind(item.kind)) {
      throw new SaveFormatError(`${path}.kind`, `unknown food ${String(item.kind)}`);
    }
    const scale = nonNegative(item.scale, `${path}.scale`);
    if (scale === 0) {
      throw new SaveFormatError(`${path}.scale`, 'must be positive');
    }
    const appearedAt = nonNegative(item.appearedAt, `${path}.appearedAt`);
    const freshUntil = nonNegative(item.freshUntil, `${path}.freshUntil`);
    const goneAt = nonNegative(item.goneAt, `${path}.goneAt`);
    if (!(appearedAt <= freshUntil && freshUntil <= goneAt)) {
      throw new SaveFormatError(`${path}.goneAt`, 'the times must be in order');
    }
    if (typeof item.spoiled !== 'boolean') {
      throw new SaveFormatError(`${path}.spoiled`, 'must be true or false');
    }
    return {
      id,
      kind: item.kind,
      scale,
      x: finite(item.x, `${path}.x`),
      z: finite(item.z, `${path}.z`),
      yaw: finite(item.yaw, `${path}.yaw`),
      appearedAt,
      freshUntil,
      goneAt,
      spoiled: item.spoiled,
      sugarMg: nonNegative(item.sugarMg, `${path}.sugarMg`),
      proteinMg: nonNegative(item.proteinMg, `${path}.proteinMg`),
      waterMg: nonNegative(item.waterMg, `${path}.waterMg`),
      takenMg: nonNegative(item.takenMg, `${path}.takenMg`),
      ...materialOf(item.materialMg, `${path}.materialMg`),
    };
  });
  return { lastSlot, items };
}

/** A rare material's mass (M5-05a): only its own pieces have one. */
function materialOf(raw: unknown, path: string): Pick<FoodItemData, 'materialMg'> {
  return raw === undefined ? {} : { materialMg: nonNegative(raw, path) };
}

export function parseAphids(raw: unknown): SavedAphids[] | null {
  if (raw === null) return null;
  const colonies = list(raw, 'world.aphids').map((value, k): SavedAphids => {
    const path = `world.aphids[${k}]`;
    const colony = record(value, path);
    const count = nonNegative(colony.count, `${path}.count`);
    const eggs = nonNegative(colony.eggs, `${path}.eggs`);
    const stored = nonNegative(colony.stored, `${path}.stored`);
    // In winter only the eggs are left (M4-02b); a plant with neither has no aphids.
    if (count === 0 && eggs === 0 && stored === 0) {
      throw new SaveFormatError(`${path}.count`, 'must be positive without eggs');
    }
    if (typeof colony.known !== 'boolean') {
      throw new SaveFormatError(`${path}.known`, 'must be true or false');
    }
    return {
      plant: nonNegativeInteger(colony.plant, `${path}.plant`),
      count,
      honeydewMg: nonNegative(colony.honeydewMg, `${path}.honeydewMg`),
      known: colony.known,
      worldMs: colony.worldMs === null ? null : nonNegative(colony.worldMs, `${path}.worldMs`),
      eggs,
      stored,
    };
  });
  if (new Set(colonies.map((colony) => colony.plant)).size !== colonies.length) {
    throw new SaveFormatError('world.aphids', 'one colony per plant');
  }
  return colonies;
}
