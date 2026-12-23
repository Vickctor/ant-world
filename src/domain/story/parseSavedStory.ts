import type { SavedStorm } from '../climate/Storm';
import {
  finiteInteger,
  flag,
  nonNegative,
  nonNegativeInteger,
  oneOf,
  record,
  SaveFormatError,
} from '../sim/saveFields';
import { type SavedStory, STORY_TURNS } from './Story';

/** The storyteller's memory (schema 57, M5-03a). */
export function parseTurns(raw: unknown): SavedStory | null {
  if (raw === null) return null;
  const story = record(raw, 'world.story');
  return {
    nextDay: story.nextDay === null ? null : finiteInteger(story.nextDay, 'world.story.nextDay'),
    last: oneOf(story.last, STORY_TURNS, 'world.story.last'),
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
