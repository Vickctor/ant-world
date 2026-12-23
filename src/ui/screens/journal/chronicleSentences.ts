import type { ChronicleLine } from '@application/presenters/ChroniclePresenter';
import { formatInteger } from '../../i18n/format';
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
    case 'queenAgeing':
      return t('chronicle.line.queenAgeing', { name, percent: formatInteger(line.count ?? 0) });
    case 'queenWeakened':
    case 'queenRecovered':
      return t(`chronicle.line.${line.kind}`, { name });
    case 'famineBegan':
    case 'famineEnded':
    case 'feast':
    case 'hunt':
      return t(`chronicle.line.${line.kind}.${line.param}` as MessageKey);
    case 'spider':
      return t(`chronicle.line.spider.${line.param}` as MessageKey, {
        count: formatInteger(line.count ?? 0),
      });
    case 'cloudburst':
      return stormSentence(line);
    case 'peak':
      return t('chronicle.line.peak', { count: formatInteger(line.count ?? 0) });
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

/** The longer sentence behind „Bővebben”. */
export function chronicleDetail(line: ChronicleLine): string {
  return t(`chronicle.long.${line.kind}`);
}
