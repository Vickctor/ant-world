import type { HuntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import { t } from './t';

/**
 * A squad's chances in a sentence. The spider is mostly driven off, not killed (MS-11): its good
 * odds are about that.
 */
export function oddsSentence(kind: PreyKind, odds: HuntOdds): string {
  if (kind === 'spider' && odds === 'good') return t('prey.odds.spiderGood');
  if (kind === 'spider' && odds === 'sure') return t('prey.odds.spiderSure');
  return t(`prey.odds.${odds}`);
}
