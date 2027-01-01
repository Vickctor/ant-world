import type { StatsChart } from '@application/presenters/StatsPresenter';
import { formatHour, formatInteger, formatRoughDuration } from '../../i18n/format';
import { type MessageKey, t } from '../../i18n/t';

type Sentence = NonNullable<StatsChart['trend']>;

/** Charts whose trend has a rose / fell / steady sentence of their own. */
const MOVING = new Set<string>(['population', 'brood']);

/**
 * A chart's sentence as text (M2-07e): the presenter gives codes and numbers, the words are
 * here; the simple words have their own, shorter ones.
 */
export function statsSentence(
  chart: StatsChart['id'],
  sentence: Sentence,
  part: 'trend' | 'forecast',
  simple: boolean,
): string {
  const group = `stats.${part}${simple ? 'Kid' : ''}`;
  const key = part === 'trend' && MOVING.has(chart) ? `${chart}.${sentence.code}` : sentence.code;
  // The codes are the presenter's (statsSentences.ts); a test reads every one of them.
  return t(`${group}.${key}` as MessageKey, paramsOf(sentence, simple));
}

function numberText(name: string, value: number): string {
  if (name === 'at') return formatHour(value);
  return name === 'minutes' ? formatRoughDuration(value) : formatInteger(value);
}

function paramsOf(sentence: Sentence, simple: boolean): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [name, value] of Object.entries(sentence.n)) params[name] = numberText(name, value);
  // A time is a clock hour, or a rough span of minutes.
  params.time = params.at ?? params.minutes ?? '';
  const what = sentence.what;
  if (what === 'sugar' || what === 'protein' || what === 'water') {
    params.store = t(`stats.stores.${what}`);
  }
  if (what === 'drought' || what === 'heat') {
    params.kind = t(simple ? `stats.dryKindsKid.${what}` : `stats.dryKinds.${what}`);
  }
  return params;
}
