import type { ChronicleLine } from '@application/presenters/ChroniclePresenter';
import type { WildId } from '@domain/wilds/Wilds';
import { formatInteger } from '../../i18n/format';
import type { HU_LOSSES } from '../../i18n/huLosses';
import { type MessageKey, t } from '../../i18n/t';

/** The line's short sentence, from its code and parameters (M2-07c). */
export function chronicleSentence(line: ChronicleLine): string {
  const name = line.name ?? t('chronicle.someone');
  switch (line.kind) {
    case 'stamp':
      return t('chronicle.line.stamp', { stamp: t(`stamps.name.${line.param}` as MessageKey) });
    case 'farewell':
      return t(`chronicle.line.farewell.${line.param ?? 'age'}` as MessageKey, { name });
    case 'favourite':
      return t(`chronicle.line.favourite.${line.param ?? 'age'}` as MessageKey, {
        name,
        days: formatInteger(line.count ?? 0),
      });
    case 'leaderLost':
      return t('chronicle.line.leaderLost', { name, count: formatInteger(line.count ?? 0) });
    case 'queenAgeing':
      return t('chronicle.line.queenAgeing', { name, percent: formatInteger(line.count ?? 0) });
    case 'queenWeakened':
    case 'queenRecovered':
    case 'queenRaised':
      return t(`chronicle.line.${line.kind}`, { name });
    case 'famineBegan':
    case 'famineEnded':
    case 'feast':
    case 'hunt':
    case 'wildFound':
    case 'wildOpened':
    case 'wildLoss':
      return t(`chronicle.line.${line.kind}.${line.param}` as MessageKey);
    case 'spider':
    case 'web':
    case 'antlion':
    case 'toad':
    case 'lizard':
      return t(`chronicle.line.${line.kind}.${line.param}` as MessageKey, {
        count: formatInteger(line.count ?? 0),
      });
    case 'cloudburst':
      return stormSentence(line);
    case 'bounty':
      return feastSentence(line);
    case 'flight':
      return t('chronicle.line.flight', {
        stars: line.param ?? '1',
        count: formatInteger(line.count ?? 0),
      });
    case 'alatesGrown':
    case 'alatesGone':
    case 'bird':
    case 'peak':
    case 'huntLoss':
    case 'aphidsEaten':
      return t(`chronicle.line.${line.kind}`, { count: formatInteger(line.count ?? 0) });
    default:
      return t(`chronicle.line.${line.kind}`);
  }
}

/** What the cloudburst did (M5-03a): kept out, ran in, or drowned ants too. */
function stormSentence({ param, count }: ChronicleLine): string {
  if (param === 'dry') return t('chronicle.line.cloudburst.dry');
  if (!count) return t('chronicle.line.cloudburst.wet');
  return t('chronicle.line.cloudburst.flooded', { count: formatInteger(count) });
}

/** What the ants made of the great feast (M5-03b). */
function feastSentence({ param, count }: ChronicleLine): string {
  if (!count) return t('chronicle.line.bounty.none');
  return t(`chronicle.line.bounty.${param}` as MessageKey, { mg: formatInteger(count) });
}

/** Why a heavy loss happened, and its source (M5-03b); null for a line that tells of none. */
export function lossReason(line: ChronicleLine): { text: string; source: string } | null {
  const loss = lossOf(line);
  return loss && { text: t(`losses.${loss}.text`), source: t(`losses.${loss}.source`) };
}

function lossOf({ kind, param, count }: ChronicleLine): keyof typeof HU_LOSSES | null {
  switch (kind) {
    case 'bird':
    case 'huntLoss':
    case 'aphidsEaten':
    case 'aphidsGone':
      return kind;
    case 'famineBegan':
      return param === 'thirst' ? 'thirst' : 'hunger';
    case 'spider':
    case 'web':
    case 'antlion':
    case 'toad':
    case 'lizard':
      return param === 'caught' ? kind : null;
    case 'wildLoss':
      return param as WildId;
    case 'cloudburst':
      return param === 'flooded' && count ? kind : null;
    default:
      return null;
  }
}

/** The longer sentence behind „Bővebben”. */
export function chronicleDetail(line: ChronicleLine): string {
  return t(`chronicle.long.${line.kind}`);
}
