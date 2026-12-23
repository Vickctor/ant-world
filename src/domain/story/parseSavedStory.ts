import type { SavedStorm } from '../climate/Storm';
import {
  finite,
  finiteInteger,
  flag,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { FOOD_KINDS } from '../world/FoodItem';
import type { SavedFeast } from './Feast';
import { type SavedStory, STORY_TURNS } from './Story';
import { SPELL_KINDS, type WinterSpell } from './WinterSpell';

/** The storyteller's memory (schema 57, M5-03a). */
export function parseTurns(raw: unknown): SavedStory | null {
  if (raw === null) return null;
  const story = record(raw, 'world.story');
  return {
    nextDay: story.nextDay === null ? null : finiteInteger(story.nextDay, 'world.story.nextDay'),
    last: oneOf(story.last, STORY_TURNS, 'world.story.last'),
    feast: parseFeast(story.feast),
    winter: parseSpell(story.winter),
  };
}

/** The latest winter's event (schema 63, M10-03). */
function parseSpell(raw: unknown): WinterSpell | null {
  if (raw === null) return null;
  const spell = record(raw, 'world.story.winter');
  const at = (key: string) => `world.story.winter.${key}`;
  const fromMs = finite(spell.fromMs, at('fromMs'));
  const untilMs = finite(spell.untilMs, at('untilMs'));
  if (untilMs < fromMs) throw new SaveFormatError(at('untilMs'), 'ends before it begins');
  return { kind: oneOf(spell.kind, SPELL_KINDS, at('kind')), fromMs, untilMs };
}

/** The feast lying in the forest (schema 58, M5-03b). */
function parseFeast(raw: unknown): SavedFeast | null {
  if (raw === null) return null;
  const feast = record(raw, 'world.story.feast');
  const at = (key: string) => `world.story.feast.${key}`;
  return {
    foodId: nonNegativeInteger(feast.foodId, at('foodId')),
    kind: oneOf(feast.kind, FOOD_KINDS, at('kind')),
    since: finite(feast.since, at('since')),
    until: finite(feast.until, at('until')),
    wholeMg: nonNegative(feast.wholeMg, at('wholeMg')),
    takenMg: nonNegative(feast.takenMg, at('takenMg')),
    spiderAt: feast.spiderAt === null ? null : finite(feast.spiderAt, at('spiderAt')),
  };
}

/** The latest cloudburst (schema 57, M5-03a). */
export function parseStorm(raw: unknown): SavedStorm | null {
  if (raw === null) return null;
  const storm = record(raw, 'world.weather.storm');
  const at = (key: string) => `world.weather.storm.${key}`;
  const whole = (key: string) => nonNegativeInteger(storm[key], at(key));
  const amount = (key: string) => nonNegative(storm[key], at(key));
  const fromSlot = whole('fromSlot');
  const toSlot = whole('toSlot');
  if (toSlot < fromSlot) throw new SaveFormatError(at('toSlot'), 'ends before it begins');
  return {
    fromSlot,
    toSlot,
    mild: flag(storm.mild, at('mild')),
    doneSlot: storm.doneSlot === null ? null : whole('doneSlot'),
    floodedSlots: whole('floodedSlots'),
    ants: whole('ants'),
    sugarMg: amount('sugarMg'),
    proteinMg: amount('proteinMg'),
    over: flag(storm.over, at('over')),
  };
}
