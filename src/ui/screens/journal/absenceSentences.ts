import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { WeatherKind } from '@domain/climate/Weather';
import type { DeathCause } from '@domain/colony/Corpses';
import type { AbsenceRecord } from '@domain/journal/AbsenceRecord';
import type { ChamberPurpose } from '@domain/world/Zone';
import { formatInteger, formatRoughDuration, formatShare } from '../../i18n/format';
import { t } from '../../i18n/t';

const MS_PER_MINUTE = 60_000;
const DEATH_CAUSES: readonly DeathCause[] = [
  'age',
  'hunger',
  'thirst',
  'fight',
  'spider',
  'flood',
  'wild',
  'bird',
  'antlion',
  'toad',
  'lizard',
];

/**
 * The few sentences of an absence's summary (M2-06): how long it was, the weather, the food,
 * the young, the losses, the cleaning and the digging (M3-03). The numbers below them are the page's.
 */
export function absenceSentences(record: AbsenceRecord, shares: StoreShares): string[] {
  return [
    ...timeSentences(record),
    ...weatherSentences(record.weatherHours),
    ...foodSentences(record, shares),
    ...lifeSentences(record),
    ...cleaningSentences(record),
    ...diggingSentences(record),
    ...ruleSentences(record),
  ];
}

function timeSentences(record: AbsenceRecord): string[] {
  const spanMs = record.toWall - record.fromWall;
  const span = formatRoughDuration(spanMs / MS_PER_MINUTE);
  const sentences = [t('journal.away.span', { span })];
  if (record.restedMs > 0) {
    const rested = formatRoughDuration(record.restedMs / MS_PER_MINUTE);
    const lived = formatRoughDuration((spanMs - record.restedMs) / MS_PER_MINUTE);
    sentences.push(t('journal.away.rested', { rested, lived }));
  }
  return sentences;
}

function weatherSentences(hours: Readonly<Record<WeatherKind, number>>): string[] {
  let mostly: WeatherKind | null = null;
  for (const kind of Object.keys(hours) as WeatherKind[]) {
    if (hours[kind] > 0 && (mostly === null || hours[kind] > hours[mostly])) mostly = kind;
  }
  if (mostly === null) return [];
  const sentences = [t('journal.away.weather', { kind: t(`journal.away.weatherKind.${mostly}`) })];
  if (mostly !== 'rain' && hours.rain > 0) {
    sentences.push(t('journal.away.rain', { hours: formatInteger(hours.rain) }));
  }
  return sentences;
}

/** What the food brought in fills of each HUD store meter, in percent (M5-02g). */
type StoreShares = AwaySummaryViewModel['shares'];

function foodSentences(record: AbsenceRecord, shares: StoreShares): string[] {
  const sentences = [foodSentence(record.foodAppeared, record.foodUsed)];
  const items: string[] = [];
  for (const [kind, mg] of [
    ['sugar', record.sugarMg],
    ['protein', record.proteinMg],
    ['water', record.waterMg],
  ] as const) {
    if (mg < 0.5) continue;
    const share = formatShare(shares[kind]);
    items.push(t(`journal.away.item.${kind}`, { value: formatInteger(mg), share }));
  }
  if (items.length > 0) sentences.push(t('journal.away.brought', { items: listed(items) }));
  if (record.honeydewMg >= 1) {
    sentences.push(t('journal.away.honeydew', { honeydew: formatInteger(record.honeydewMg) }));
  }
  if (record.aphidsFound > 0) {
    sentences.push(t('journal.away.aphidsFound', { count: formatInteger(record.aphidsFound) }));
  }
  return sentences;
}

function foodSentence(appeared: number, used: number): string {
  if (appeared === 0 && used === 0) return t('journal.away.noFood');
  if (used === 0) return t('journal.away.foodUntouched', { appeared: formatInteger(appeared) });
  if (appeared === 0) return t('journal.away.foodUsed', { used: formatInteger(used) });
  return t('journal.away.food', { appeared: formatInteger(appeared), used: formatInteger(used) });
}

function lifeSentences(record: AbsenceRecord): string[] {
  const sentences = [
    record.hatched > 0
      ? t('journal.away.hatched', { count: formatInteger(record.hatched) })
      : t('journal.away.noneHatched'),
  ];
  const { departed } = record;
  let died = 0;
  const causes: string[] = [];
  for (const cause of DEATH_CAUSES) {
    if (departed[cause] === 0) continue;
    died += departed[cause];
    causes.push(t(`journal.away.cause.${cause}`, { count: formatInteger(departed[cause]) }));
  }
  sentences.push(
    died > 0
      ? t('journal.away.died', { count: formatInteger(died), causes: causes.join(', ') })
      : t('journal.away.noneDied'),
  );
  if (departed.farewell > 0) {
    sentences.push(t('journal.away.farewell', { count: formatInteger(departed.farewell) }));
  }
  // Everybody knows the queen: her death has a sentence of its own.
  const queenLost =
    record.queen === 'died' ||
    (record.queen === 'replaced' && record.before.queenCondition !== null);
  const familiar = record.familiar.length - (queenLost ? 1 : 0);
  if (familiar > 0) {
    sentences.push(t('journal.away.familiar', { count: formatInteger(familiar) }));
  }
  if (record.queen !== 'well') sentences.push(t(`journal.away.queen.${record.queen}`));
  if (record.ended) sentences.push(t('journal.away.ended'));
  return sentences;
}

function cleaningSentences(record: AbsenceRecord): string[] {
  const waste = formatInteger(record.carriedOutMg);
  if (record.bodiesCarried > 0) {
    const bodies = formatInteger(record.bodiesCarried);
    return [t('journal.away.cleanedBodies', { waste, bodies })];
  }
  return record.carriedOutMg >= 1 ? [t('journal.away.cleaned', { waste })] : [];
}

/** The player's rules that came on meanwhile (M10-11). */
function ruleSentences(record: AbsenceRecord): string[] {
  return record.rules.map(({ when, act }) =>
    t('rules.fired', { when: t(`rules.when.${when}`), act: t(`rules.act.${act}`) }),
  );
}

type DugKind = ChamberPurpose | 'plain';

/** The places dug out, by purpose in the order first dug, and the soil carried out (M3-03). */
function diggingSentences(record: AbsenceRecord): string[] {
  const sentences: string[] = [];
  const kinds: DugKind[] = [];
  const counts = new Map<DugKind, number>();
  for (const purpose of record.dug) {
    const kind = purpose ?? 'plain';
    if (!counts.has(kind)) kinds.push(kind);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  if (kinds.length > 0) {
    const items = kinds.map((kind) =>
      t(`journal.away.dugItem.${kind}`, { count: formatInteger(counts.get(kind) ?? 0) }),
    );
    sentences.push(t('journal.away.dug', { items: listed(items) }));
  }
  if (record.soilMm3 >= 1) {
    sentences.push(t('journal.away.soil', { soil: formatInteger(record.soilMm3) }));
  }
  return sentences;
}

/** "a, b és c". */
function listed(items: readonly string[]): string {
  const last = items.at(-1) ?? '';
  if (items.length < 2) return last;
  return `${items.slice(0, -1).join(', ')} ${t('journal.away.and')} ${last}`;
}
